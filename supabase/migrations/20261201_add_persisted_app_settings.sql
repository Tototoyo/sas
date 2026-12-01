-- Add the tables needed by the app for persistent utility categories,
-- payment types, and the Asset Inventory form. Safe to run more than once.
-- Back up the Supabase project before applying schema changes.

CREATE TABLE IF NOT EXISTS public.utility_categories (
  name TEXT PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS public.payment_types (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS public.assets (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  location TEXT NOT NULL,
  purchase_date DATE NOT NULL,
  warranty DATE,
  supplier TEXT NOT NULL,
  condition TEXT NOT NULL DEFAULT 'Good',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Application access is handled by authenticated same-origin server API routes.
-- The follow-up secure_app_tables_for_server_api migration enables RLS and
-- removes browser-role grants after the app tables are present.
