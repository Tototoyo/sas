import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

export interface AppSession {
  role: 'Admin' | 'Staff';
  username: string;
  staffId?: string;
  staffName: string;
  isMasterAdmin: boolean;
  expiresAt: number;
}

export const APP_TABLES = [
  'staff_members', 'staff_shifts', 'staff_tasks', 'staff_absences', 'staff_advances',
  'staff_bonuses', 'rooms', 'assets', 'walk_in_guests', 'accommodation_bookings',
  'activities', 'speedboat_trips', 'taxi_boat_options', 'extras', 'activity_bookings',
  'utility_records', 'utility_categories', 'payment_types', 'external_sales',
  'platform_payments', 'system_config',
] as const;

export type AppTable = typeof APP_TABLES[number];
export const HOSTEL_MEDIA_BUCKET = 'hideaway-private-media';

const ADMIN_ONLY_TABLES = new Set<AppTable>([
  'staff_members', 'staff_shifts', 'staff_tasks', 'staff_absences', 'staff_advances',
  'staff_bonuses', 'assets', 'utility_categories', 'payment_types', 'external_sales',
  'platform_payments', 'system_config', 'activities', 'speedboat_trips',
  'taxi_boat_options', 'extras',
]);
const STAFF_WRITABLE_TABLES = new Set<AppTable>([
  'rooms', 'walk_in_guests', 'accommodation_bookings', 'activity_bookings',
]);
export const STAFF_READABLE_TABLES = new Set<AppTable>([
  'staff_members', 'rooms', 'walk_in_guests', 'accommodation_bookings', 'activities',
  'speedboat_trips', 'taxi_boat_options', 'extras', 'activity_bookings',
  'utility_records', 'utility_categories', 'payment_types',
]);

export function getServiceClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error('Missing server environment variables SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  return createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
}

function sessionSecret(): Buffer {
  const override = process.env.APP_SESSION_SECRET;
  if (override) {
    if (override.length < 32) throw new Error('APP_SESSION_SECRET must be at least 32 characters.');
    return Buffer.from(override);
  }

  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!serviceKey || serviceKey.length < 32) throw new Error('SUPABASE_SERVICE_ROLE_KEY is required to sign app sessions.');
  return Buffer.from(hkdfSync('sha256', serviceKey, 'hideaway-session-cookie', 'internal-app-session-v1', 32));
}

function sign(payload: string): string {
  return createHmac('sha256', sessionSecret()).update(payload).digest('base64url');
}

export function createSessionCookie(session: Omit<AppSession, 'expiresAt'>): string {
  const payload = Buffer.from(JSON.stringify({ ...session, expiresAt: Date.now() + 8 * 60 * 60 * 1000 })).toString('base64url');
  const token = `${payload}.${sign(payload)}`;
  const secure = process.env.VERCEL === '1' ? '; Secure' : '';
  return `hideaway_session=${token}; HttpOnly; Path=/; SameSite=Lax; Max-Age=28800${secure}`;
}

export function clearSessionCookie(): string {
  const secure = process.env.VERCEL === '1' ? '; Secure' : '';
  return `hideaway_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export function readSession(req: any): AppSession | null {
  const cookies = String(req.headers?.cookie || '').split(';').map((part: string) => part.trim());
  const token = cookies.find((part: string) => part.startsWith('hideaway_session='))?.slice('hideaway_session='.length);
  if (!token) return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  try {
    const expected = Buffer.from(sign(payload));
    const provided = Buffer.from(signature);
    if (expected.length !== provided.length || !timingSafeEqual(expected, provided)) return null;
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as AppSession;
    if (session.expiresAt <= Date.now() || !['Admin', 'Staff'].includes(session.role)) return null;
    return session;
  } catch {
    return null;
  }
}

export function isAllowedTable(value: unknown): value is AppTable {
  return typeof value === 'string' && (APP_TABLES as readonly string[]).includes(value);
}

export function canWrite(session: AppSession, table: AppTable, action: string): boolean {
  if (session.role === 'Admin') return true;
  if (action === 'upsertMany' || ADMIN_ONLY_TABLES.has(table) || !STAFF_WRITABLE_TABLES.has(table)) return false;
  if (table === 'rooms' && action !== 'upsert') return false;
  return true;
}

export function checkSameOrigin(req: any, res: any): boolean {
  const origin = req.headers?.origin;
  const host = req.headers?.host;
  if (!origin || !host) return true;
  try {
    if (new URL(origin).host !== host) {
      res.status(403).json({ error: 'Cross-origin request blocked.' });
      return false;
    }
    return true;
  } catch {
    res.status(403).json({ error: 'Invalid request origin.' });
    return false;
  }
}
