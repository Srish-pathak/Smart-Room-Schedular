-- ==============================================================================
-- seed.sql
-- Smart Room Scheduler: Realistic Initial Campus Rooms & Seed Data
-- ==============================================================================

INSERT INTO public.rooms (id, name, building, floor, room_number, capacity, description, amenities, room_type, image_url, is_active, maintenance_status)
VALUES
  (
    '11111111-1111-1111-1111-111111111111',
    'Seminar Hall A',
    'School of Engineering & Technology',
    1,
    'SH-101',
    120,
    'Tiered auditorium with dual 4K laser projectors, acoustic surround sound, and high-lumen lighting.',
    '["Projector", "Smartboard", "AC", "Surround Sound", "Microphone System", "Wheelchair Accessible"]'::jsonb,
    'seminar',
    'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational'
  ),
  (
    '22222222-2222-2222-2222-222222222222',
    'Seminar Hall B',
    'School of Engineering & Technology',
    1,
    'SH-102',
    80,
    'Mid-sized multimedia auditorium suitable for department guest lectures and technical defenses.',
    '["Projector", "AC", "Podium Mic", "High-Speed Wi-Fi", "Wheelchair Accessible"]'::jsonb,
    'seminar',
    'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational'
  ),
  (
    '33333333-3333-3333-3333-333333333333',
    'Computer Lab 1 (Turing Computing Lab)',
    'Ramanujan Computing Complex',
    2,
    'LAB-201',
    40,
    'Equipped with 40 high-performance workstations, dual monitors, Linux/Windows dual boot, and instructor console.',
    '["40 Workstations", "Gigabit LAN", "Projector", "AC", "Whiteboard", "UPS Backup"]'::jsonb,
    'lab',
    'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational'
  ),
  (
    '44444444-4444-4444-4444-444444444444',
    'Computer Lab 2 (AI & Data Science Lab)',
    'Ramanujan Computing Complex',
    2,
    'LAB-202',
    35,
    'Specialized workstation lab with NVIDIA RTX GPUs for deep learning training, CUDA development, and research simulations.',
    '["GPU Workstations", "Projector", "Smartboard", "AC", "High-Speed Wi-Fi", "Docker Environment"]'::jsonb,
    'lab',
    'https://images.unsplash.com/photo-1531482615713-2afd69097998?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational'
  ),
  (
    '55555555-5555-5555-5555-555555555555',
    'Executive Conference Room',
    'Administrative Block',
    3,
    'CONF-301',
    20,
    'Boardroom layout featuring an 85-inch interactive 4K display, motorized conferencing camera, and executive seating.',
    '["85-inch 4K Display", "Video Conferencing", "Conference Mic", "AC", "Refreshment Bar"]'::jsonb,
    'conference',
    'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational'
  ),
  (
    '66666666-6666-6666-6666-666666666666',
    'Faculty Meeting Room',
    'School of Engineering & Technology',
    2,
    'FAC-205',
    15,
    'Quiet meeting suite for department curriculum meetings, faculty board reviews, and academic consultations.',
    '["Whiteboard", "AC", "TV Screen", "Wi-Fi", "Ergonomic Chairs"]'::jsonb,
    'discussion',
    'https://images.unsplash.com/photo-1577495508048-b635879837f1?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational'
  ),
  (
    '77777777-7777-7777-7777-777777777777',
    'Collaborative Discussion Room',
    'Central Library Complex',
    1,
    'DISC-104',
    10,
    'Glass-walled breakout room designed for student group projects, hackathon preparations, and peer code reviews.',
    '["Glass Whiteboard", "Wall-mounted Monitor", "High-Speed Wi-Fi", "AC"]'::jsonb,
    'discussion',
    'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational'
  ),
  (
    '88888888-8888-8888-8888-888888888888',
    'Innovation & Robotics Lab',
    'School of Engineering & Technology',
    1,
    'INNOV-110',
    25,
    'Equipped with 3D printers, oscilloscope testing stations, IoT microcontrollers, and collaborative workbench tables.',
    '["3D Printers", "Hardware Workbenches", "Projector", "Soldering Stations", "AC", "Safety Equipment"]'::jsonb,
    'lab',
    'https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=1200&q=80',
    true,
    'operational'
  )
ON CONFLICT (id) DO NOTHING;
