# The Hideaway Hostel Management

Internal hostel management app. Application data is read and written through authenticated server API routes, which connect to Supabase with a server-only service role key.

## Supabase setup

For a new Supabase project, run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase SQL Editor.

For an existing project, keep its data and run these additive migrations in order:

1. [`supabase/migrations/20261201_add_persisted_app_settings.sql`](supabase/migrations/20261201_add_persisted_app_settings.sql)
2. [`supabase/migrations/20261202_secure_app_tables_for_server_api.sql`](supabase/migrations/20261202_secure_app_tables_for_server_api.sql)

The second migration enables RLS and removes browser-role access from app tables. It does not delete application rows. The server API uses the service role key to perform authorized reads and writes.

## Vercel environment variables

In Vercel Project Settings → Environment Variables, add the following for Production and any Preview environments you use:

- `VITE_SUPABASE_URL`: your Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY`: the Supabase `service_role` key (server only; never use a `VITE_` prefix)
- `APP_SESSION_SECRET`: a unique random value with at least 32 characters

Redeploy after setting the variables. Do not add an anon write policy to fix RLS errors; the app authenticates staff/admin sessions before the server API writes data.

## Local development

Create `.env.local` with the same three values, then run:

```sh
npm install
npm run dev
```

The Vite development server exposes the same `/api/auth` and `/api/hostel` handlers used in Vercel.
