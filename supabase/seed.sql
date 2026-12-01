-- ==============================================================================
-- seed.sql
-- SAMPLE / DEMONSTRATION CAMPUS DATA ONLY
-- Note: These sample buildings, departments, and rooms are configurable demo
-- templates for development/staging. Administrators should manage actual room
-- inventories, capacities, and policies through the Admin panel.
-- These records do NOT represent official IIT (BHU) administrative schedules.
-- ==============================================================================

INSERT INTO public.institutional_config (
  id,
  institution_name,
  operational_hours,
  min_booking_minutes,
  max_booking_minutes,
  max_advance_days,
  pending_blocks_availability,
  default_requires_approval,
  holidays
) VALUES (
  'default',
  'IIT (BHU), Varanasi — Campus Room Scheduler (Sample Template)',
  '{"start":"08:00","end":"21:00"}'::jsonb,
  15,
  480,
  60,
  false,
  true,
  '[]'::jsonb
)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.buildings (id, name, code, floors, address, is_active)
VALUES
  ('bld-lhc', 'Lecture Hall Complex (Sample)', 'LHC', 3, 'Academic Zone', true),
  ('bld-cse', 'Dept. of Computer Science Block (Sample)', 'CSE', 3, 'Engineering Wing', true),
  ('bld-ece', 'Dept. of Electronics Block (Sample)', 'ECE', 2, 'Engineering Wing', true),
  ('bld-admin', 'Central Seminar & Admin Block (Sample)', 'ADM', 3, 'Central Campus', true),
  ('bld-lib', 'Central Library Study Wing (Sample)', 'LIB', 2, 'Library Square', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.departments (id, name, code, building_id, building_name, is_active)
VALUES
  ('dept-caa', 'Central Academic Affairs', 'CAA', 'bld-admin', 'Central Seminar & Admin Block (Sample)', true),
  ('dept-cse', 'Computer Science & Engineering', 'CSE', 'bld-cse', 'Dept. of Computer Science Block (Sample)', true),
  ('dept-ece', 'Electronics Engineering', 'ECE', 'bld-ece', 'Dept. of Electronics Block (Sample)', true),
  ('dept-me', 'Mechanical Engineering', 'ME', 'bld-lhc', 'Lecture Hall Complex (Sample)', true),
  ('dept-lib', 'Central Library & Study Resources', 'LIB', 'bld-lib', 'Central Library Study Wing (Sample)', true)
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.rooms (
  id, name, building, building_id, department, department_id, floor, room_number,
  capacity, description, amenities, room_type, seating_arrangement, accessibility_info,
  image_url, is_active, maintenance_status, operational_status, requires_approval,
  buffer_minutes, is_sample_data
)
VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    'Sample Lecture Hall L-101',
    'Lecture Hall Complex (Sample)',
    'bld-lhc',
    'Central Academic Affairs',
    'dept-caa',
    1,
    'L-101',
    180,
    'Sample tiered lecture hall equipped for undergraduate courses, guest talks, and department assemblies.',
    '["Dual Projector", "Podium Mic", "AC", "Acoustic Panels", "Wi-Fi"]'::jsonb,
    'Lecture Hall',
    'Tiered Fixed Auditorium',
    'Ground-floor ramp, 4 wheelchair bays, assistive listening loop',
    'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational',
    'available',
    true,
    15,
    true
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'Sample Seminar Hall S-201',
    'Central Seminar & Admin Block (Sample)',
    'bld-admin',
    'Central Academic Affairs',
    'dept-caa',
    2,
    'S-201',
    80,
    'Sample seminar hall configured for thesis defenses, academic colloquia, and workshops.',
    '["Projector", "Smart Board", "AC", "Video Conferencing", "Microphone", "Wi-Fi"]'::jsonb,
    'Seminar Room',
    'Theater / Convertible Chairs',
    'Elevator access, step-free entry',
    'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational',
    'available',
    true,
    15,
    true
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    'Sample Systems Computing Lab C-201',
    'Dept. of Computer Science Block (Sample)',
    'bld-cse',
    'Computer Science & Engineering',
    'dept-cse',
    2,
    'C-201',
    45,
    'Sample workstation laboratory for programming tutorials, lab exams, and hands-on workshops.',
    '["Workstations", "Gigabit LAN", "Projector", "AC", "Whiteboard", "UPS"]'::jsonb,
    'Laboratory',
    'Clustered Lab Benches',
    'Elevator access on west wing',
    'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational',
    'available',
    true,
    15,
    true
  ),
  (
    '44444444-4444-4444-4444-444444444444',
    'Sample AI & Research Lab C-202',
    'Dept. of Computer Science Block (Sample)',
    'bld-cse',
    'Computer Science & Engineering',
    'dept-cse',
    2,
    'C-202',
    30,
    'Sample graduate research lab with compute workstations and smart display for project demos.',
    '["GPU Workstations", "Smart Board", "Projector", "AC", "Wi-Fi"]'::jsonb,
    'Laboratory',
    'Research Pods',
    'Elevator access, adjustable-height desk available',
    'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational',
    'available',
    true,
    15,
    true
  ),
  (
    '55555555-5555-5555-5555-555555555555',
    'Sample Executive Conference Room A-301',
    'Central Seminar & Admin Block (Sample)',
    'bld-admin',
    'Central Academic Affairs',
    'dept-caa',
    3,
    'A-301',
    22,
    'Sample conference suite with video conferencing equipment for faculty committee and senate sub-group meetings.',
    '["4K Display", "Video Conferencing", "Conference Mic", "AC", "Wi-Fi"]'::jsonb,
    'Conference Room',
    'Executive Boardroom Table',
    'Elevator access, wide doorway',
    'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational',
    'available',
    true,
    15,
    true
  ),
  (
    '66666666-6666-6666-6666-666666666666',
    'Sample ECE Seminar Room E-104',
    'Dept. of Electronics Block (Sample)',
    'bld-ece',
    'Electronics Engineering',
    'dept-ece',
    1,
    'E-104',
    60,
    'Sample departmental classroom and seminar space for technical talks and postgraduate electives.',
    '["Projector", "Whiteboard", "AC", "Audio System", "Wi-Fi"]'::jsonb,
    'Classroom',
    'Standard Classroom Rows',
    'Ground floor step-free corridor',
    'https://images.unsplash.com/photo-1517048676732-d65bc937f952?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational',
    'available',
    false,
    10,
    true
  ),
  (
    '77777777-7777-7777-7777-777777777777',
    'Sample Collaborative Meeting Room L-104',
    'Central Library Study Wing (Sample)',
    'bld-lib',
    'Central Library & Study Resources',
    'dept-lib',
    1,
    'LIB-104',
    12,
    'Sample glass-walled breakout meeting room for student project reviews and group study.',
    '["Glass Whiteboard", "Wall Display", "AC", "Wi-Fi"]'::jsonb,
    'Meeting Room',
    'Round Table Collaboration',
    'Step-free main library entrance',
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational',
    'available',
    false,
    0,
    true
  ),
  (
    '88888888-8888-8888-8888-888888888888',
    'Sample Hardware & Design Studio E-108',
    'Dept. of Electronics Block (Sample)',
    'bld-ece',
    'Electronics Engineering',
    'dept-ece',
    1,
    'E-108',
    25,
    'Sample laboratory studio with workbenches, prototyping tools, and display screen.',
    '["Hardware Workbenches", "Oscilloscopes", "Projector", "AC", "Safety Kit"]'::jsonb,
    'Laboratory',
    'Workshop Benches',
    'Ground-floor accessible entrance',
    'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational',
    'available',
    true,
    15,
    true
  )
ON CONFLICT (id) DO NOTHING;
