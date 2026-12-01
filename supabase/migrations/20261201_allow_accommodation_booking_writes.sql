-- The current client uses a browser-side login and sends Supabase requests as
-- anon. This policy allows accommodation booking CRUD from that client.
-- Anyone who obtains the project's public URL and anon/publishable key can use
-- this table through the API. Replace this policy with Supabase Auth role
-- policies before using the database for sensitive production guest records.

ALTER TABLE public.accommodation_bookings ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE
ON public.accommodation_bookings
TO anon, authenticated;

DROP POLICY IF EXISTS hideaway_accommodation_app_access
ON public.accommodation_bookings;

CREATE POLICY hideaway_accommodation_app_access
ON public.accommodation_bookings
FOR ALL
TO anon, authenticated
USING (true)
WITH CHECK (true);
