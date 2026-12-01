import path from 'path';
import { defineConfig, loadEnv, type Plugin, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import authHandler from './api/auth';
import hostelHandler from './api/hostel';
import mediaHandler from './api/media';

type ApiHandler = (req: any, res: any) => Promise<unknown> | unknown;

async function dispatchLocalApi(handler: ApiHandler, req: any, res: any) {
  try {
    if (typeof res.status !== 'function') {
      res.status = (code: number) => { res.statusCode = code; return res; };
    }
    if (typeof res.json !== 'function') {
      res.json = (body: unknown) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.end(JSON.stringify(body));
        return res;
      };
    }
    if (req.method === 'POST') {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      req.body = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    }
    await handler(req, res);
  } catch (error) {
    console.error('Local API request failed:', error);
    res.statusCode = 500;
    res.end(JSON.stringify({ error: 'Local API request failed.' }));
  }
}

function localApiPlugin(): Plugin {
  return {
    name: 'hideaway-local-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/auth', (req, res) => {
        void dispatchLocalApi(authHandler, req, res);
      });
      server.middlewares.use('/api/hostel', (req, res) => {
        void dispatchLocalApi(hostelHandler, req, res);
      });
      server.middlewares.use('/api/media', (req, res) => {
        void dispatchLocalApi(mediaHandler, req, res);
      });
    },
  };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    // Vite does not copy .env values into Node's process.env for server handlers.
    // Load them here so the local API uses the same server-only credentials as Vercel.
    for (const [key, value] of Object.entries(env)) {
      if (process.env[key] === undefined) process.env[key] = value;
    }
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react(), localApiPlugin()],
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
