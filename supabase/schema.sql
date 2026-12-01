-- The Hideaway: Complete PostgreSQL Schema for Supabase
-- Initial setup for a new Supabase project. For an existing project, apply the
-- additive SQL files in supabase/migrations; CREATE TABLE IF NOT EXISTS does
-- not change columns on tables that already exist.

-- 1. System Configuration & Master Access
CREATE TABLE IF NOT EXISTS system_config (
    key TEXT PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

INSERT INTO system_config (key, value)
VALUES ('admin_master_password', '"admin888"')
ON CONFLICT (key) DO NOTHING;

-- 2. Staff Members & Credentials
CREATE TABLE IF NOT EXISTS staff_members (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'Staff',
    salary NUMERIC NOT NULL DEFAULT 0,
    contact TEXT,
    employee_id TEXT NOT NULL UNIQUE,
    login_id TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Staff HR: Bonuses, Advances, Absences, Tasks, Shifts
CREATE TABLE IF NOT EXISTS staff_bonuses (
    id TEXT PRIMARY KEY,
    staff_id TEXT REFERENCES staff_members(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    amount NUMERIC NOT NULL,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS staff_advances (
    id TEXT PRIMARY KEY,
    staff_id TEXT REFERENCES staff_members(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    amount NUMERIC NOT NULL,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS staff_absences (
    id TEXT PRIMARY KEY,
    staff_id TEXT REFERENCES staff_members(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    reason TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS staff_tasks (
    id TEXT PRIMARY KEY,
    description TEXT NOT NULL,
    assigned_to TEXT REFERENCES staff_members(id) ON DELETE SET NULL,
    due_date DATE NOT NULL,
    status TEXT NOT NULL DEFAULT 'Pending',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS staff_shifts (
    id TEXT PRIMARY KEY,
    date DATE NOT NULL,
    staff_name TEXT NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL
);

-- 4. Rooms and Beds
CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    condition TEXT NOT NULL DEFAULT 'Good',
    maintenance_notes TEXT DEFAULT '',
    beds JSONB DEFAULT '[]'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Asset Inventory records managed by the app.
CREATE TABLE IF NOT EXISTS assets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    location TEXT NOT NULL,
    purchase_date DATE NOT NULL,
    warranty DATE,
    supplier TEXT NOT NULL,
    condition TEXT NOT NULL DEFAULT 'Good',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS beds (
    -- Compatibility table only; current app bed records are stored in rooms.beds JSONB.
    id TEXT PRIMARY KEY,
    room_id TEXT REFERENCES rooms(id) ON DELETE CASCADE,
    number INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'Ready'
);

-- 5. Bookings: Walk-ins & Online Platforms
CREATE TABLE IF NOT EXISTS walk_in_guests (
    id TEXT PRIMARY KEY,
    guest_name TEXT NOT NULL,
    room_id TEXT REFERENCES rooms(id),
    bed_number INTEGER,
    check_in_date DATE NOT NULL,
    number_of_nights INTEGER NOT NULL DEFAULT 1,
    price_per_night NUMERIC NOT NULL,
    amount_paid NUMERIC NOT NULL,
    payment_method TEXT NOT NULL,
    nationality TEXT,
    id_number TEXT,
    notes TEXT,
    status TEXT NOT NULL DEFAULT 'Paid',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS accommodation_bookings (
    id TEXT PRIMARY KEY,
    guest_name TEXT NOT NULL,
    platform TEXT NOT NULL,
    room_id TEXT REFERENCES rooms(id),
    bed_number INTEGER,
    check_in_date DATE NOT NULL,
    number_of_nights INTEGER NOT NULL DEFAULT 1,
    total_price NUMERIC NOT NULL,
    amount_paid NUMERIC NOT NULL,
    status TEXT NOT NULL DEFAULT 'Deposit Paid',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 6. Activities, Tours, Boats & Bookings
CREATE TABLE IF NOT EXISTS activities (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    price NUMERIC NOT NULL,
    image_url TEXT,
    commission NUMERIC DEFAULT 0,
    type TEXT NOT NULL DEFAULT 'Internal',
    company_cost NUMERIC DEFAULT 0
);

CREATE TABLE IF NOT EXISTS speedboat_trips (
    id TEXT PRIMARY KEY,
    route TEXT NOT NULL,
    company TEXT NOT NULL,
    price NUMERIC NOT NULL,
    cost NUMERIC NOT NULL,
    commission NUMERIC DEFAULT 0
);

CREATE TABLE IF NOT EXISTS taxi_boat_options (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price NUMERIC NOT NULL,
    commission NUMERIC DEFAULT 0
);

CREATE TABLE IF NOT EXISTS extras (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    price NUMERIC NOT NULL,
    commission NUMERIC DEFAULT 0
);

CREATE TABLE IF NOT EXISTS activity_bookings (
    id TEXT PRIMARY KEY,
    item_id TEXT NOT NULL,
    item_type TEXT NOT NULL,
    item_name TEXT NOT NULL,
    staff_id TEXT REFERENCES staff_members(id),
    booking_date DATE NOT NULL,
    customer_price NUMERIC NOT NULL,
    number_of_people INTEGER NOT NULL DEFAULT 1,
    discount NUMERIC DEFAULT 0,
    extras JSONB,
    extras_total NUMERIC DEFAULT 0,
    payment_method TEXT NOT NULL,
    receipt_image TEXT, -- Current app stores the uploaded image data URL here.
    fuel_cost NUMERIC DEFAULT 0,
    captain_cost NUMERIC DEFAULT 0,
    item_cost NUMERIC DEFAULT 0,
    employee_commission NUMERIC DEFAULT 0,
    hostel_commission NUMERIC DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 7. Utilities & Financial Extras
CREATE TABLE IF NOT EXISTS utility_records (
    id TEXT PRIMARY KEY,
    utility_type TEXT NOT NULL,
    date DATE NOT NULL,
    cost NUMERIC NOT NULL,
    bill_image TEXT, -- Current app stores the uploaded image data URL here.
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS utility_categories (
    name TEXT PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS payment_types (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS external_sales (
    id TEXT PRIMARY KEY,
    date DATE NOT NULL,
    amount NUMERIC NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS platform_payments (
    id TEXT PRIMARY KEY,
    date DATE NOT NULL,
    platform TEXT NOT NULL,
    amount NUMERIC NOT NULL,
    booking_reference TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- The current app authenticates in the browser and reaches Supabase as anon.
-- Permit the app's accommodation booking CRUD until Supabase Auth is integrated.
ALTER TABLE public.accommodation_bookings ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.accommodation_bookings TO anon, authenticated;
DROP POLICY IF EXISTS hideaway_accommodation_app_access ON public.accommodation_bookings;
CREATE POLICY hideaway_accommodation_app_access
ON public.accommodation_bookings
FOR ALL TO anon, authenticated
USING (true)
WITH CHECK (true);
