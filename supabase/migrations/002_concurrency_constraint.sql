-- ==============================================================================
-- 002_concurrency_constraint.sql
-- Smart Room Scheduler: Database-Level Double-Booking Prevention Engine
-- ==============================================================================

-- Enable the btree_gist extension required for multi-column GiST exclusion constraints
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Drop existing constraint if it was already applied
ALTER TABLE public.bookings 
  DROP CONSTRAINT IF EXISTS no_overlapping_active_bookings;

-- Enforce half-open range overlap prevention [start_time, end_time)
-- Two confirmed bookings for the same room cannot overlap:
-- Condition: room_id = existing.room_id AND [start, end) && [existing.start, existing.end)
ALTER TABLE public.bookings
  ADD CONSTRAINT no_overlapping_active_bookings 
  EXCLUDE USING gist (
    room_id WITH =,
    tstzrange(start_time, end_time, '[)') WITH &&
  ) 
  WHERE (status = 'confirmed');

COMMENT ON CONSTRAINT no_overlapping_active_bookings ON public.bookings IS 
  'Mathematically guarantees zero double-bookings for the same room during active confirmed intervals.';
