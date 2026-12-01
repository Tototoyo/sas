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

-- This app currently uses a custom client-side login and the Supabase anon key.
-- Do not enable RLS here until the app has been migrated to Supabase Auth and
-- appropriate per-role policies have been implemented; doing so now would
-- block the app, while permissive anon policies would expose hostel data.
