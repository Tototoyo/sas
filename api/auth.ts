import { timingSafeEqual } from 'node:crypto';
import { createSessionCookie, clearSessionCookie, getServiceClient, checkSameOrigin, readSession, type AppSession } from '../server/shared.js';

function bodyOf(req: any): Record<string, any> {
  if (req.body && typeof req.body === 'object') return req.body;
  try { return JSON.parse(String(req.body || '{}')); } catch { return {}; }
}

function textEqual(a: unknown, b: unknown): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET') {
    const session = readSession(req);
    if (!session) return res.status(401).json({ error: 'Please log in again.' });
    return res.status(200).json({ session: { ...session, expiresAt: undefined } });
  }

  if (req.method === 'DELETE') {
    res.setHeader('Set-Cookie', clearSessionCookie());
    return res.status(200).json({ success: true });
  }

  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed.' });
  if (!checkSameOrigin(req, res)) return;

  try {
    const { mode, username, password } = bodyOf(req);
    if (typeof password !== 'string' || !password) return res.status(400).json({ error: 'Password is required.' });
    const client = getServiceClient();
    let session: Omit<AppSession, 'expiresAt'> | null = null;

    if (mode === 'admin') {
      const { data, error } = await client.from('system_config').select('value').eq('key', 'admin_master_password').maybeSingle();
      if (error) throw error;
      const storedPassword = typeof data?.value === 'string' ? data.value : null;
      if (storedPassword && textEqual(password, storedPassword)) {
        session = { role: 'Admin', username: 'admin', staffName: 'Master Admin', isMasterAdmin: true };
      }
    } else if (mode === 'staff') {
      const login = typeof username === 'string' ? username.trim().toLowerCase() : '';
      if (!login) return res.status(400).json({ error: 'Staff login ID is required.' });
      const { data, error } = await client.from('staff_members').select('id,name,role,employee_id,login_id,password');
      if (error) throw error;
      const staff = (data || []).find((row: any) =>
        String(row.login_id || '').toLowerCase() === login || String(row.employee_id || '').toLowerCase() === login,
      );
      if (staff && textEqual(password, staff.password)) {
        const role = staff.role === 'Admin' ? 'Admin' : 'Staff';
        session = {
          role,
          username: staff.login_id || staff.employee_id,
          staffId: staff.id,
          staffName: staff.name,
          isMasterAdmin: false,
        };
      }
    } else {
      return res.status(400).json({ error: 'Invalid login mode.' });
    }

    if (!session) return res.status(401).json({ error: 'Invalid username or password.' });
    res.setHeader('Set-Cookie', createSessionCookie(session));
    return res.status(200).json({ session });
  } catch (error: any) {
    console.error('Authentication error:', error);
    return res.status(500).json({ error: error?.message || 'Login service failed.' });
  }
}
