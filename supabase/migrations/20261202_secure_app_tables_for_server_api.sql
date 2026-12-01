-- The app now authenticates through same-origin Vercel API functions.
-- Those functions use SUPABASE_SERVICE_ROLE_KEY on the server; browser anon
-- requests must not be able to read or change app tables.

DO $$
DECLARE
  table_name TEXT;
  policy_row RECORD;
BEGIN
  FOR policy_row IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = ANY (ARRAY[
        'system_config','staff_members','staff_bonuses','staff_advances','staff_absences',
        'staff_tasks','staff_shifts','rooms','assets','beds','walk_in_guests',
        'accommodation_bookings','activities','speedboat_trips','taxi_boat_options',
        'extras','activity_bookings','utility_records','utility_categories','payment_types',
        'external_sales','platform_payments'
      ])
      AND roles && ARRAY['anon','public']::name[]
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', policy_row.policyname, policy_row.schemaname, policy_row.tablename);
  END LOOP;

  FOREACH table_name IN ARRAY ARRAY[
    'system_config','staff_members','staff_bonuses','staff_advances','staff_absences',
    'staff_tasks','staff_shifts','rooms','assets','beds','walk_in_guests',
    'accommodation_bookings','activities','speedboat_trips','taxi_boat_options',
    'extras','activity_bookings','utility_records','utility_categories','payment_types',
    'external_sales','platform_payments'
  ] LOOP
    IF to_regclass('public.' || table_name) IS NOT NULL THEN
      EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM PUBLIC, anon, authenticated', table_name);
    END IF;
  END LOOP;
END $$;

-- Keep receipt and utility images in a private Storage bucket, not large base64
-- strings in the application tables. Access is mediated by the authenticated API.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('hideaway-private-media', 'hideaway-private-media', false, 3145728)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit;

-- Remove the temporary booking-only anon policy if it was applied earlier.
DO $$
BEGIN
  IF to_regclass('public.accommodation_bookings') IS NOT NULL THEN
    DROP POLICY IF EXISTS hideaway_accommodation_app_access ON public.accommodation_bookings;
  END IF;
END $$;
