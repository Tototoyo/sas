import { getServiceClient, HOSTEL_MEDIA_BUCKET, readSession } from '../server/shared.js';

const ALLOWED_PATH = /^(activity_bookings\/[a-f0-9]{64}\/receipt_image|utility_records\/[a-f0-9]{64}\/bill_image)$/;

export default async function handler(req: any, res: any) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed.' });
  if (!readSession(req)) return res.status(401).json({ error: 'Please log in to view this image.' });

  const path = new URL(String(req.url || '/'), 'http://localhost').searchParams.get('path') || '';
  if (!ALLOWED_PATH.test(path)) return res.status(400).json({ error: 'Invalid image path.' });

  try {
    const { data, error } = await getServiceClient().storage.from(HOSTEL_MEDIA_BUCKET).download(path);
    if (error || !data) return res.status(404).json({ error: 'Image not found.' });
    res.setHeader('Content-Type', data.type || 'application/octet-stream');
    res.statusCode = 200;
    return res.end(Buffer.from(await data.arrayBuffer()));
  } catch (error: any) {
    console.error('Load hostel image error:', error);
    return res.status(500).json({ error: error?.message || 'Could not load image.' });
  }
}
