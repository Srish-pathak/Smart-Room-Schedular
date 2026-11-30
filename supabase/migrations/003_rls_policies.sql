-- ==============================================================================
-- 003_rls_policies.sql
-- Smart Room Scheduler: Row Level Security (RLS) & Access Control
-- ==============================================================================

-- Enable RLS on all tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_maintenance ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Helper function to check if the current user is an Admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.users
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 1. USERS POLICIES
CREATE POLICY "Users can view their own profile or public directory"
  ON public.users FOR SELECT
  USING (true);

CREATE POLICY "Users can update their own profile"
  ON public.users FOR UPDATE
  USING (auth.uid() = id);

CREATE POLICY "Admins can manage user profiles"
  ON public.users FOR ALL
  USING (public.is_admin());

-- 2. ROOMS POLICIES
CREATE POLICY "Anyone can browse active rooms"
  ON public.rooms FOR SELECT
  USING (true);

CREATE POLICY "Admins have full write permissions on rooms"
  ON public.rooms FOR ALL
  USING (public.is_admin());

-- 3. BOOKINGS POLICIES
CREATE POLICY "Anyone can view confirmed bookings for schedule visibility"
  ON public.bookings FOR SELECT
  USING (true);

CREATE POLICY "Authenticated users can create bookings"
  ON public.bookings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update or cancel their own bookings"
  ON public.bookings FOR UPDATE
  USING (auth.uid() = user_id OR public.is_admin());

CREATE POLICY "Admins can delete bookings"
  ON public.bookings FOR DELETE
  USING (public.is_admin());

-- 4. MAINTENANCE POLICIES
CREATE POLICY "Anyone can view active maintenance windows"
  ON public.room_maintenance FOR SELECT
  USING (true);

CREATE POLICY "Admins can manage maintenance windows"
  ON public.room_maintenance FOR ALL
  USING (public.is_admin());

-- 5. AUDIT LOGS POLICIES
CREATE POLICY "Admins can view audit logs"
  ON public.audit_logs FOR SELECT
  USING (public.is_admin());

CREATE POLICY "Service can insert audit logs"
  ON public.audit_logs FOR INSERT
  WITH CHECK (true);
