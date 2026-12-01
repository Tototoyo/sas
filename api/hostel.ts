import { createHash } from 'node:crypto';
import { APP_TABLES, canWrite, checkSameOrigin, getServiceClient, HOSTEL_MEDIA_BUCKET, isAllowedTable, readSession, STAFF_READABLE_TABLES, type AppTable } from '../server/shared.js';

const PAGE_SIZE = 500;
const MEDIA_COLUMN: Partial<Record<AppTable, string>> = {
  activity_bookings: 'receipt_image',
  utility_records: 'bill_image',
};

function mediaPath(table: AppTable, id: string, column: string): string {
  const idHash = createHash('sha256').update(id).digest('hex');
  return `${table}/${idHash}/${column}`;
}

async function prepareMediaRecord(
  client: ReturnType<typeof getServiceClient>,
  table: AppTable,
  record: Record<string, any>,
  pathsToDelete: Set<string>,
): Promise<Record<string, any>> {
  const column = MEDIA_COLUMN[table];
  if (!column || !(column in record)) return record;
  const id = typeof record.id === 'string' ? record.id : '';
  if (!id) throw new Error(`A record ID is required to save ${column}.`);
  const path = mediaPath(table, id, column);
  const value = record[column];

  if (typeof value === 'string' && value.startsWith('data:')) {
    const match = value.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) throw new Error(`Unsupported image format for ${column}.`);
    const bytes = Buffer.from(match[2], 'base64');
    if (!bytes.length || bytes.length > 2_800_000) throw new Error('Image is too large. Choose a smaller image.');
    const { error } = await client.storage.from(HOSTEL_MEDIA_BUCKET).upload(path, bytes, {
      contentType: match[1],
      upsert: true,
      cacheControl: '3600',
    });
    if (error) throw error;
    return { ...record, [column]: `storage://${path}` };
  }

  if (typeof value === 'string' && value.startsWith('/api/media?path=')) {
    const currentPath = new URL(value, 'http://localhost').searchParams.get('path');
    if (currentPath !== path) throw new Error('Image reference does not match this record.');
    return { ...record, [column]: `storage://${path}` };
  }

  if (typeof value === 'string' && value.startsWith('storage://')) {
    if (value !== `storage://${path}`) throw new Error('Image reference does not match this record.');
    return record;
  }

  pathsToDelete.add(path);
  return record;
}

async function removeStoredMedia(client: ReturnType<typeof getServiceClient>, paths: Iterable<string>) {
  const items = [...new Set(paths)];
  if (!items.length) return;
  const { error } = await client.storage.from(HOSTEL_MEDIA_BUCKET).remove(items);
  if (error) console.error('Could not clean up hostel media:', error.message);
}

async function selectAllRows(client: ReturnType<typeof getServiceClient>, table: AppTable, columns: string) {
  const orderColumn = table === 'system_config' ? 'key' : table === 'utility_categories' ? 'name' : 'id';
  const rows: any[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const response = await client.from(table).select(columns).order(orderColumn).range(offset, offset + PAGE_SIZE - 1);
    if (response.error) return { data: null, error: response.error };
    const page = response.data || [];
    rows.push(...page);
    if (page.length < PAGE_SIZE) return { data: rows, error: null };
  }
}

function bodyOf(req: any): Record<string, any> {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(String(req.body || '{}')); } catch { return {}; }
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  const session = readSession(req);
  if (!session) return res.status(401).json({ error: 'Your session expired. Please log in again.' });

  if (req.method === 'GET') {
    try {
      const client = getServiceClient();
      // Staff only receives data used by their booking, room, and utility screens.
      const tablesToLoad = session.role === 'Admin' ? APP_TABLES : APP_TABLES.filter(table => STAFF_READABLE_TABLES.has(table));
      const responses = await Promise.all(tablesToLoad.map(async table => [
        table,
        await selectAllRows(client, table, session.role !== 'Admin' && table === 'staff_members' ? 'id,name,role' : '*'),
      ] as const));
      const failure = responses.find(([, response]) => response.error);
      if (failure) throw new Error(`Could not load ${failure[0]}: ${failure[1].error?.message}`);
      const data: Record<string, any[]> = Object.fromEntries(APP_TABLES.map(table => [table, []]));
      for (const [table, response] of responses) data[table] = response.data || [];
      for (const table of tablesToLoad) {
        const column = MEDIA_COLUMN[table];
        if (!column) continue;
        for (const row of data[table]) {
          const value = row[column];
          if (typeof value === 'string' && value.startsWith('storage://')) {
            const path = value.slice('storage://'.length);
            row[column] = `/api/media?path=${encodeURIComponent(path)}`;
          }
        }
      }

      return res.status(200).json({ data });
    } catch (error: any) {
      console.error('Load hostel data error:', error);
      return res.status(500).json({ error: error?.message || 'Could not load hostel data.' });
    }
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!checkSameOrigin(req, res)) return;

  try {
    const client = getServiceClient();
    const { action, tableName, record, records, id, keyColumn = 'id' } = bodyOf(req);
    if (!isAllowedTable(tableName)) return res.status(400).json({ error: 'Unknown database table.' });
    if (!canWrite(session, tableName, action)) return res.status(403).json({ error: 'Your account cannot change this data.' });

    let query: any;
    const pathsToDelete = new Set<string>();
    if (action === 'upsert' && record && typeof record === 'object' && !Array.isArray(record)) {
      const prepared = await prepareMediaRecord(client, tableName, record, pathsToDelete);
      query = client.from(tableName).upsert(prepared);
    } else if (action === 'upsertMany' && Array.isArray(records)) {
      const prepared: Record<string, any>[] = [];
      for (const row of records) {
        if (!row || typeof row !== 'object' || Array.isArray(row)) return res.status(400).json({ error: 'Invalid record data.' });
        prepared.push(await prepareMediaRecord(client, tableName, row, pathsToDelete));
      }
      query = client.from(tableName).upsert(prepared);
    } else if (action === 'delete' && typeof id === 'string' && ['id', 'name'].includes(keyColumn)) {
      query = client.from(tableName).delete().eq(keyColumn, id);
      const column = MEDIA_COLUMN[tableName];
      if (column && keyColumn === 'id') pathsToDelete.add(mediaPath(tableName, id, column));
    } else {
      return res.status(400).json({ error: 'Invalid database operation.' });
    }

    const { error } = await query;
    if (error) throw error;
    await removeStoredMedia(client, pathsToDelete);
    return res.status(200).json({ success: true });
  } catch (error: any) {
    console.error('Save hostel data error:', error);
    return res.status(500).json({ error: error?.message || 'Could not save data.' });
  }
}
