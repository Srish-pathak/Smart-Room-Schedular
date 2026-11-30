# Project Rules: Smart Room Scheduler

- **Tech Stack:** React 19 + TypeScript + Vite + Tailwind CSS v4 (Frontend), Node.js + Express + TypeScript (Backend), Supabase (PostgreSQL + RLS / Firebase Auth), Google Gemini 2.5 Flash SDK.
- **Design System:** Clean, modern enterprise SaaS aesthetic with Deep Navy (`#0F172A` / `#1E3A8A`), Teal (`#0D9488`), and Soft Gold (`#F59E0B`) accent palette. High contrast, accessible, mobile-first responsive.
- **Code Quality:** Strict TypeScript (`noImplicitAny`), modular folder structure (`components/`, `hooks/`, `services/`, `utils/`, `server/controllers/`, `server/middleware/`), proper error boundaries, and zero hardcoded secrets.
- **Concurrency Invariant:** Zero double-bookings. Every booking mutation must be protected by an atomic lock / database range exclusion (`start_time < existing.end_time AND end_time > existing.start_time`), returning HTTP 409 Conflict with sister-room suggestions.
- **Resilient AI:** Gemini calls must enforce an 8-second timeout guard with a deterministic mathematical scoring fallback when API keys are unconfigured or rate-limited.
- **Verification:** Always run `npm test` (unit/concurrency tests) and `npm run build` after major changes.
