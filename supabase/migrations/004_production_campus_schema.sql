-- ==============================================================================
-- 004_production_campus_schema.sql
-- Production Campus Room Booking Extensions: Buildings, Departments,
-- Institutional Policies, Room Lifecycle Metadata, Booking Approval Workflow,
-- and Maintenance Conflict Prevention.
-- ==============================================================================

-- 1. BUILDINGS TABLE
CREATE TABLE IF NOT EXISTS public.buildings (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  floors INT NOT NULL DEFAULT 3 CHECK (floors >= 1),
  address TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 2. DEPARTMENTS TABLE
CREATE TABLE IF NOT EXISTS public.departments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  building_id TEXT REFERENCES public.buildings(id) ON DELETE SET NULL,
  building_name TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 3. INSTITUTIONAL CONFIG TABLE (Singleton / Keyed Policy Store)
CREATE TABLE IF NOT EXISTS public.institutional_config (
  id TEXT PRIMARY KEY DEFAULT 'default',
  institution_name TEXT NOT NULL DEFAULT 'IIT (BHU), Varanasi — Campus Room Scheduler',
  operational_hours JSONB NOT NULL DEFAULT '{"start":"08:00","end":"21:00"}'::jsonb,
  min_booking_minutes INT NOT NULL DEFAULT 15 CHECK (min_booking_minutes >= 5),
  max_booking_minutes INT NOT NULL DEFAULT 480 CHECK (max_booking_minutes <= 1440),
  max_advance_days INT NOT NULL DEFAULT 60 CHECK (max_advance_days >= 1),
  pending_blocks_availability BOOLEAN NOT NULL DEFAULT false,
  default_requires_approval BOOLEAN NOT NULL DEFAULT true,
  holidays JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

-- 4. EXTEND USERS TABLE WITH DEPARTMENT
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS department TEXT,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now());

-- 5. EXTEND ROOMS TABLE WITH COMPLETE CAMPUS INVENTORY METADATA
ALTER TABLE public.rooms
  ADD COLUMN IF NOT EXISTS building_id TEXT REFERENCES public.buildings(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS department TEXT DEFAULT 'Central Academic Administration',
  ADD COLUMN IF NOT EXISTS department_id TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS seating_arrangement TEXT NOT NULL DEFAULT 'Standard Flexible',
  ADD COLUMN IF NOT EXISTS accessibility_info TEXT NOT NULL DEFAULT 'Step-free access',
  ADD COLUMN IF NOT EXISTS operational_status TEXT NOT NULL DEFAULT 'available',
  ADD COLUMN IF NOT EXISTS requires_approval BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS buffer_minutes INT NOT NULL DEFAULT 15 CHECK (buffer_minutes >= 0),
  ADD COLUMN IF NOT EXISTS availability_schedule JSONB NOT NULL DEFAULT '{"openDays":[1,2,3,4,5,6],"startHour":"08:00","endHour":"21:00"}'::jsonb,
  ADD COLUMN IF NOT EXISTS is_sample_data BOOLEAN NOT NULL DEFAULT false;

-- Relax legacy room_type / maintenance_status constraints so modern RoomType & OperationalStatus values work cleanly
ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_room_type_check;
ALTER TABLE public.rooms
  ADD CONSTRAINT rooms_room_type_check
  CHECK (room_type IN (
    'Lecture Hall', 'Classroom', 'Seminar Room', 'Conference Room', 'Laboratory', 'Meeting Room',
    'lecture', 'lab', 'seminar', 'conference', 'discussion'
  ));

ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_operational_status_check;
ALTER TABLE public.rooms
  ADD CONSTRAINT rooms_operational_status_check
  CHECK (operational_status IN ('available', 'maintenance', 'unavailable', 'decommissioned'));

-- 6. EXTEND BOOKINGS TABLE FOR APPROVAL WORKFLOW, ATTENDEES, & TYPES
ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS booking_type TEXT NOT NULL DEFAULT 'Academic',
  ADD COLUMN IF NOT EXISTS attendee_count INT NOT NULL DEFAULT 1 CHECK (attendee_count > 0),
  ADD COLUMN IF NOT EXISTS creator_name TEXT,
  ADD COLUMN IF NOT EXISTS creator_email TEXT,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS cancelled_at TIMESTAMPTZ;

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_booking_type_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_booking_type_check
  CHECK (booking_type IN ('Academic', 'Meeting', 'Seminar', 'Workshop', 'Event', 'Research'));

ALTER TABLE public.bookings DROP CONSTRAINT IF EXISTS bookings_status_check;
ALTER TABLE public.bookings
  ADD CONSTRAINT bookings_status_check
  CHECK (status IN ('Pending', 'Approved', 'Rejected', 'Cancelled', 'Completed', 'confirmed', 'cancelled', 'pending'));

-- 7. UPDATE GIST EXCLUSION CONSTRAINT TO COVER 'Approved' AND LEGACY 'confirmed'
ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS no_overlapping_active_bookings;

ALTER TABLE public.bookings
  ADD CONSTRAINT no_overlapping_active_bookings
  EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_time, end_time, '[)') WITH &&
  )
  WHERE (status IN ('Approved', 'confirmed'));

-- 8. RLS POLICIES FOR NEW TABLES
ALTER TABLE public.buildings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.institutional_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read buildings" ON public.buildings;
CREATE POLICY "Anyone can read buildings" ON public.buildings FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admins manage buildings" ON public.buildings;
CREATE POLICY "Admins manage buildings" ON public.buildings FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Anyone can read departments" ON public.departments;
CREATE POLICY "Anyone can read departments" ON public.departments FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admins manage departments" ON public.departments;
CREATE POLICY "Admins manage departments" ON public.departments FOR ALL USING (public.is_admin());

DROP POLICY IF EXISTS "Anyone can read institutional config" ON public.institutional_config;
CREATE POLICY "Anyone can read institutional config" ON public.institutional_config FOR SELECT USING (true);
DROP POLICY IF EXISTS "Admins manage institutional config" ON public.institutional_config;
CREATE POLICY "Admins manage institutional config" ON public.institutional_config FOR ALL USING (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_rooms_operational_status ON public.rooms(operational_status, is_active);
CREATE INDEX IF NOT EXISTS idx_bookings_status_time ON public.bookings(status, start_time);
CREATE INDEX IF NOT EXISTS idx_maintenance_room_time ON public.room_maintenance(room_id, start_time, end_time);
