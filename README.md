# Campus Room Booking System (Smart Room Scheduler)

A full-stack university campus room discovery, scheduling, conflict-prevention, and approval management web application built for academic institutional workflows (configured for **IIT (BHU), Varanasi** campus use cases).

> **Disclaimer:** This project is an independent software platform designed for campus room scheduling workflows. Sample room templates included for demonstration do **not** represent official IIT (BHU) administrative records, and this application is not officially endorsed or operated by IIT (BHU), Varanasi.

- **Live Deployment:** https://smart-room-schedular.vercel.app/
- **Repository:** https://github.com/Srish-pathak/Smart-Room-Schedular

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Objectives](#3-objectives)
4. [Key Features (Implemented)](#4-key-features-implemented)
5. [User Roles & Permissions](#5-user-roles--permissions)
6. [Booking Lifecycle & Approval Workflow](#6-booking-lifecycle--approval-workflow)
7. [Availability & Conflict-Prevention Logic](#7-availability--conflict-prevention-logic)
8. [AI Room Allocator Explanation](#8-ai-room-allocator-explanation)
9. [Tech Stack](#9-tech-stack)
10. [System Architecture](#10-system-architecture)
11. [Database Architecture](#11-database-architecture)
12. [Project Folder Structure](#12-project-folder-structure)
13. [Installation Requirements](#13-installation-requirements)
14. [Local Setup Instructions](#14-local-setup-instructions)
15. [Environment Variable Configuration](#15-environment-variable-configuration)
16. [Database Setup & Migrations](#16-database-setup--migrations)
17. [Running the Frontend](#17-running-the-frontend)
18. [Running the Backend](#18-running-the-backend)
19. [Testing Instructions](#19-testing-instructions)
20. [Deployment Instructions (Vercel)](#20-deployment-instructions-vercel)
21. [API Endpoint Reference](#21-api-endpoint-reference)
22. [Security & Access-Control Overview](#22-security--access-control-overview)
23. [Screenshots & UI Walkthrough](#23-screenshots--ui-walkthrough)
24. [Troubleshooting](#24-troubleshooting)
25. [Future Scope](#25-future-scope)
26. [Contribution Guidelines](#26-contribution-guidelines)
27. [License](#27-license)

---

## 1. Project Overview

**Smart Room Scheduler** provides a centralized portal where students, faculty members, and campus administrators can browse academic spaces, check real-time slot availability, submit room reservation requests, manage administrative approvals, block maintenance periods, and inspect daily/weekly occupancy matrices.

All validation, authorization, conflict detection, and approval state transitions execute on the backend API (`/api/v1/*`), backed by persistent storage (Supabase PostgreSQL or Cloud Firestore) rather than browser-only or simulated state.

---

## 2. Problem Statement

University campuses manage dozens of lecture halls, laboratories, seminar rooms, and conference suites across multiple departments and buildings. Relying on spreadsheets, emails, or paper registers leads to:

- Double bookings and uncoordinated overlapping reservations
- Lack of visibility into whether a room is open during a specific date and time window
- Manual back-and-forth for approval-gated halls and labs
- No enforcement of room capacity, turnover buffers, holidays, or scheduled maintenance periods

---

## 3. Objectives

- Provide **server-enforced conflict prevention** so two active reservations can never occupy the same room simultaneously.
- Offer **accurate slot-level availability search** across capacity, building, department, room type, equipment, bookings, and maintenance windows.
- Support a **complete approval lifecycle** (`Pending` -> `Approved` / `Rejected` -> `Completed` / `Cancelled`) with re-validation on approval.
- Deliver a **clean, responsive, low-clutter interface** with dashboard metrics derived strictly from live database records.
- Make campus buildings, departments, room policies, holidays, and maintenance blocks configurable by administrators.

---

## 4. Key Features (Implemented)

- **Real-Time Room Directory & Availability Filter:** Search and filter by date, start/end time, minimum capacity, building, department, room type (`Lecture Hall`, `Classroom`, `Seminar Room`, `Conference Room`, `Laboratory`, `Meeting Room`), equipment tags, and live slot availability.
- **Standalone & Modal Booking Flows:** Full reservation form (`Event Title`, `Booking Type`, `Purpose`, `Attendees`, `Date`, `Start Time`, `End Time`) with client + Zod backend validation, capacity checking, holiday blocking, and structured `409` conflict resolution with alternative sister rooms.
- **Daily, Weekly & Room Schedule Views:** Interactive hourly schedule grid showing `Approved` bookings, `Pending` requests, and `Maintenance` windows with click-to-inspect details and click-to-book open slots.
- **Categorized Booking History (`My Bookings`):** Dedicated views for `Upcoming`, `Pending`, `Approved`, `Completed`, `Rejected` (with rejection reason), and `Cancelled`, plus `.ics` and Google Calendar export links.
- **Administrator Console:**
  - Approve/reject `Pending` requests (revalidating overlaps atomically before approving) and cancel any booking.
  - Create, edit, change operational status (`available`, `maintenance`, `unavailable`, `decommissioned`), and safely deactivate/delete rooms.
  - Schedule and remove time-bounded maintenance blocks.
  - Configure institutional policy rules (`operationalHours`, `minBookingMinutes`, `maxBookingMinutes`, `maxAdvanceDays`, `pendingBlocksAvailability`, buildings, departments, and holidays).
  - Manage user roles (`student`, `faculty`, `admin`) and review live audit logs.
- **Availability-Aware AI / Algorithmic Allocator:** Recommends open rooms based on real inventory and verified availability for the requested window.

---

## 5. User Roles & Permissions

| Capability | Student | Faculty | Administrator |
|---|---|---|---|
| Browse rooms & check availability | Yes | Yes | Yes |
| View campus schedule grid | Yes | Yes | Yes |
| Submit booking requests | Yes | Yes | Yes |
| View & cancel own bookings | Yes | Yes | Yes |
| Book past-time slots / bypass holiday rules | No | No | Yes |
| Approve / reject pending bookings | No | No | Yes |
| Create / edit / deactivate rooms | No | No | Yes |
| Schedule maintenance windows & holidays | No | No | Yes |
| Manage institutional policies & user roles | No | No | Yes |

> **Security Note:** Role assignment is authoritative on the backend (`users` collection/table + optional `ADMIN_EMAILS` environment list). Self-registration allows only `student` or `faculty`.

---

## 6. Booking Lifecycle & Approval Workflow

```mermaid
stateDiagram-v2
    [*] --> Pending: Student/Faculty books approval-required room
    [*] --> Approved: Admin booking OR instant-confirm room
    Pending --> Approved: Admin approves (after atomic conflict re-check)
    Pending --> Rejected: Admin rejects (with reason)
    Pending --> Cancelled: Owner or Admin cancels
    Approved --> Cancelled: Owner or Admin cancels before end time
    Approved --> Completed: Current time passes booking endTime
```

- When `room.requiresApproval === true` and the requester is not an administrator, the booking is created in `Pending` status.
- When an administrator clicks **Approve**, the server re-acquires the room lock and re-validates that no other `Approved` booking or `Maintenance` block overlaps the window before transitioning to `Approved` (`409` returned if a conflict appeared).

---

## 7. Availability & Conflict-Prevention Logic

All overlap checks use **half-open time intervals** `[startTime, endTime)`:

$$\text{Overlap}(A, B) \iff (A_{\text{start}} < B_{\text{end}} + \text{buffer}) \;\land\; (A_{\text{end}} + \text{buffer} > B_{\text{start}})$$

With default `bufferMinutes = 0`:

| Existing Booking | Requested Slot | Result |
|---|---|---|
| `10:00 – 11:00` | `09:00 – 10:00` | **Available** (adjacent) |
| `10:00 – 11:00` | `11:00 – 12:00` | **Available** (adjacent) |
| `10:00 – 11:00` | `09:30 – 10:30` | **Conflict (`409`)** |
| `10:00 – 11:00` | `10:00 – 11:00` | **Conflict (`409`)** |
| `10:00 – 11:00` | `10:30 – 11:30` | **Conflict (`409`)** |

Concurrency & validation guarantees:
1. **Zod Schema + Policy Validation:** Rejects `startTime >= endTime`, past-time requests (non-admin), duration outside `[minBookingMinutes, maxBookingMinutes]`, `attendeeCount > room.capacity`, inactive/maintenance rooms, campus holidays, and closed hours/days.
2. **In-Process Serialization (`RoomMutex`):** Serializes concurrent requests for the same room inside a Node instance.
3. **Database-Level Atomic Protection:**
   - **Supabase PostgreSQL:** `EXCLUDE USING gist (room_id WITH =, tstzrange(start_time, end_time, '[)') WITH &&) WHERE (status IN ('Approved', 'confirmed'))` rejects simultaneous overlapping inserts with SQLSTATE `23P01` (`409 Conflict`).
   - **Cloud Firestore:** Optimistic concurrency preconditions (`currentDocument.updateTime` / `exists: false`) on `room_schedules/{roomId}_{date}` inside `documents:commit` prevent concurrent serverless races.

---

## 8. AI Room Allocator Explanation

The Room Allocator (`/api/v1/ai/recommend` & `/api/ai/recommend`) **never invents rooms** and **never recommends an unavailable or undersized room**:

1. Queries live `rooms`, `bookings`, `maintenance_blocks`, and `institutional_config` from `dbManager`.
2. **Hard Filter:** Excludes inactive/maintenance rooms, rooms smaller than `attendeeCount`, and rooms with an overlapping reservation or maintenance block during the requested `date` + `startTime` + `endTime`.
3. **Multi-Factor Scoring Engine:** Ranks surviving candidates on:
   - Capacity suitability & utilization efficiency (right-sized rooms score higher than oversized lecture halls)
   - Required equipment match ratio
   - Room type preference
   - Building preference
4. **Optional Gemini 2.5 Flash Reasoning:** If `GEMINI_API_KEY` is configured, passes *only* the verified-available candidate list to Gemini (with an 8-second timeout and strict ID verification against the DB list) to generate natural-language reasoning; falls back cleanly to the deterministic engine if unavailable.
5. **Non-Reservation Guarantee:** Displays an explicit notice that recommendations are informational until the user submits the booking form.

---

## 9. Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, Motion
- **Backend API:** Node.js (`>=22.12.0`), Express 4, Zod 4, TypeScript
- **Authentication:** Firebase Authentication (Email/Password + Google OAuth) with server-side RS256 Firebase ID Token cryptographic verification (`src/server/firebaseAuthVerify.ts`)
- **Database Adapters (`src/server/db.ts`):**
  - **Supabase PostgreSQL** (`@supabase/supabase-js`) with GiST exclusion constraints & Row Level Security (primary production SQL target)
  - **Google Cloud Firestore** (Firestore REST API + OCC preconditions) when Supabase credentials are omitted
  - **In-Memory Store** strictly for automated tests (`NODE_ENV=test`)
- **AI (Optional):** `@google/genai` (`gemini-2.5-flash`) with deterministic fallback
- **Deployment & Testing:** Vercel (Vite static frontend + Vercel Node Serverless Functions), Vitest 5, esbuild

---

## 10. System Architecture

```mermaid
flowchart LR
    U[Browser / Mobile Client<br/>React 19 + Vite + Tailwind] -->|Firebase Auth SDK| FA[Firebase Authentication<br/>ID Token RS256]
    U -->|HTTPS + Bearer ID Token<br/>/api/v1/*| API[Express v1 Router<br/>server.ts or Vercel api/v1.ts]
    API --> AUTH[RS256 Token Verifier +<br/>Server Role Lookup]
    AUTH --> VAL[Zod + Availability &<br/>Policy Engine]
    VAL --> MUX[RoomMutex Lock]
    MUX --> DB{Storage Adapter}
    DB -->|SUPABASE_URL set| PG[(Supabase PostgreSQL<br/>GiST Exclusion + RLS)]
    DB -->|Default Serverless| FS[(Cloud Firestore<br/>OCC room_schedules)]
    VAL --> AI[AI / Algorithmic Allocator<br/>Gemini 2.5 Flash + Fallback]
```

---

## 11. Database Architecture

### Supabase PostgreSQL Schema (`supabase/migrations/`)

- `001_initial_schema.sql`: Core `users`, `rooms`, `bookings`, `room_maintenance`, `audit_logs` tables and indexes.
- `002_concurrency_constraint.sql`: `btree_gist` extension + half-open range exclusion constraint.
- `003_rls_policies.sql`: Row Level Security policies using `is_admin()` helper.
- `004_production_campus_schema.sql`: Adds `buildings`, `departments`, `institutional_config`, extends `rooms` (department, seating, accessibility, operational status, `requires_approval`, `buffer_minutes`, `availability_schedule`), extends `bookings` (`booking_type`, `attendee_count`, `rejection_reason`, `reviewed_by`, lifecycle statuses), and updates the GiST exclusion constraint.

### Cloud Firestore Collections (`firestore.rules`)

- `users/{uid}`: User profiles and authoritative roles (admins cannot be self-assigned).
- `rooms/{roomId}`: Room inventory and policies (public read, admin write).
- `bookings/{bookingId}`: Booking records and status lifecycle.
- `room_schedules/{roomId}_{date}`: OCC slot-lock documents for atomic double-booking prevention.
- `room_maintenance/{blockId}`: Admin-scheduled maintenance blocks.
- `settings/institutional_config`: Operational hours, booking bounds, buildings, departments, holidays.
- `audit_logs/{logId}`: Append-only operational and administrative audit trail.

---

## 12. Project Folder Structure

```text
Smart-Room-Schedular/
├── api/
│   ├── ai/recommend.ts          # Vercel Serverless AI endpoint
│   ├── health.ts                # Vercel Serverless health endpoint
│   └── v1.ts                    # Vercel catch-all wrapper for /api/v1/* Express router
├── src/
│   ├── auth/                    # AuthProvider, Login, Register, ForgotPassword, RBAC rules
│   ├── components/
│   │   ├── clean/               # HomeDashboard, FindRoomPage, SchedulePage, BookRoomPage,
│   │   │                        # MyBookingsPage, SimpleAdminPanel, SimpleAIAssistant,
│   │   │                        # SimpleBookingModal, RoomDetailsModal, SimpleNav
│   │   └── LoginView.tsx        # Split-screen authentication entry view
│   ├── firebase/                # Firebase initialization & sample template room definitions
│   ├── lib/
│   │   ├── apiClient.ts         # Unified typed REST client attaching Firebase Bearer ID tokens
│   │   └── conflictSolver.ts    # Half-open interval overlap, buffer, & conflict solver
│   ├── server/
│   │   ├── __tests__/           # API, concurrency, AI allocator, & E2E Express HTTP tests
│   │   ├── controllers/         # roomsController, bookingsController, adminController, aiController
│   │   ├── middleware/          # auth.ts (RS256 verify), rbac.ts, errorHandler.ts
│   │   ├── routes/v1.ts         # /api/v1 REST endpoints
│   │   ├── aiRecommend.ts       # Multi-factor allocator + Gemini 2.5 Flash integration
│   │   ├── app.ts               # Shared Express application factory
│   │   ├── db.ts                # Unified DatabaseManager (Supabase / Firestore / Memory-Test)
│   │   ├── firebaseAuthVerify.ts# Native crypto RS256 Firebase JWT verification
│   │   ├── firestoreRest.ts     # Firestore REST + atomic OCC commit client
│   │   └── types.ts             # Server TypeScript interfaces & Zod schemas
│   ├── services/authService.ts  # Firebase Auth + backend /auth/sync integration
│   ├── types.ts                 # Shared client types
│   ├── utils/roomStatus.ts      # Real-time occupancy badge calculator
│   └── App.tsx                  # Main application shell & view orchestration
├── supabase/
│   ├── migrations/              # 001 through 004 SQL migrations
│   └── seed.sql                 # Clearly labeled sample campus buildings/depts/rooms SQL
├── firestore.rules              # Firestore security rules
├── server.ts                    # Node Express + Vite dev/prod server entrypoint
├── vercel.json                  # Vercel SPA & /api/v1 serverless rewrite configuration
├── vite.config.ts               # Vite 6 + Tailwind v4 configuration
└── package.json
```

---

## 13. Installation Requirements

- **Node.js:** `>= 22.12.0` (required by Vitest 5.x and modern ESM/crypto APIs)
- **npm:** `>= 10.x`
- **Firebase Project:** Enabled Email/Password and Google Auth providers + Cloud Firestore
- **Supabase Project (Optional / Recommended for SQL):** PostgreSQL database for migrations `001`–`004`

---

## 14. Local Setup Instructions

```bash
# 1. Clone the repository
git clone https://github.com/Srish-pathak/Smart-Room-Schedular.git
cd Smart-Room-Schedular

# 2. Install dependencies
npm ci

# 3. Copy environment template
cp .env.example .env
# Edit .env with your keys (see Environment Variable Configuration below)
```

---

## 15. Environment Variable Configuration

| Variable | Required | Side | Description |
|---|---|---|---|
| `PORT` | No | Server | Local HTTP port (default `3000`) |
| `NODE_ENV` | Yes | Server | `development`, `production`, or `test` |
| `VITE_API_URL` | No | Client | API prefix (default `/api/v1`) |
| `SUPABASE_URL` | Conditional | Server | Supabase project URL; enables PostgreSQL adapter when paired with service key |
| `SUPABASE_SERVICE_ROLE_KEY` | Conditional | Server | Supabase server key (never expose to client!) |
| `FIREBASE_SERVICE_ACCOUNT` | Recommended (Firestore mode) | Server | Firebase service-account JSON (raw or base64). Lets the API write to Firestore with IAM rights instead of user tokens; fixes `DATABASE_PERMISSION_DENIED` on bookings. Never expose to client! |
| `SUPABASE_ANON_KEY` | No | Server | Fallback Supabase key |
| `ADMIN_EMAILS` | Recommended | Server | Comma-separated email addresses automatically granted `admin` role on sign-in |
| `CAMPUS_TIMEZONE` | No | Server | IANA timezone for operational hour/holiday checks (default `Asia/Kolkata`) |
| `SEED_SAMPLE_DATA` | No | Server | Set `false` to disable sample room template auto-seeding on empty Firestore (`true` by default) |
| `CORS_ORIGIN` | No | Server | Allowed cross-origin URL if frontend and API are hosted separately |
| `GEMINI_API_KEY` | No | Server | Google Gemini API key; if omitted, allocator uses deterministic scoring |
| `GEMINI_MODEL` | No | Server | Gemini model name (default `gemini-2.5-flash`) |
| `VITE_FIREBASE_*` | Optional | Client | Overrides defaults in `firebase-applet-config.json` |

---

## 16. Database Setup & Migrations

### Option A: Supabase PostgreSQL (Recommended for Production SQL)

1. Open your Supabase Dashboard -> **SQL Editor**.
2. Execute migration scripts in exact order:
   - `supabase/migrations/001_initial_schema.sql`
   - `supabase/migrations/002_concurrency_constraint.sql`
   - `supabase/migrations/003_rls_policies.sql`
   - `supabase/migrations/004_production_campus_schema.sql`
3. *(Optional Sample Data)* Run `supabase/seed.sql` to populate clearly marked sample buildings, departments, and rooms.
4. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in `.env` and Vercel Environment Variables.

### Option B: Cloud Firestore

**Core idea:** the browser never writes to the database directly. It calls the API (`/api/v1`), and the API checks login, role and booking rules, then saves to Firestore. For the save to work, the server must have its **own** Firestore access, which a service account gives it.

1. **Give the server access (required):**
   - Firebase Console → Project settings → **Service accounts** → **Generate new private key** (downloads a JSON file).
   - Put the whole JSON (or its base64) in `FIREBASE_SERVICE_ACCOUNT` in `.env` and in Vercel → Settings → Environment Variables.
   - Keep this key secret: never commit it and never prefix it with `VITE_`.
2. **Deploy the rules** (protects any direct client access):
   ```bash
   firebase deploy --only firestore:rules
   ```
3. Set `ADMIN_EMAILS` so designated administrators get `admin` access when they sign in.
4. Redeploy on Vercel (env changes apply only to new deployments).

Step-by-step credential guide: [docs/CREDENTIALS_SETUP.md](docs/CREDENTIALS_SETUP.md)

**Check it works:**
- `GET /api/v1/health` shows `"storageMode": "firestore"` and `"firestoreAuth": "service-account"` (if it says `user-token`, the key is missing or malformed).
- Sign in and book an "Instant confirm" room: it should show as confirmed, with no `DATABASE_PERMISSION_DENIED` error.
- Sign in with an `ADMIN_EMAILS` account: the Admin panel opens and can approve a pending booking.

> Without `FIREBASE_SERVICE_ACCOUNT`, the server falls back to using each user's own login token, so `firestore.rules` decide every write. Bookings work once the rules are deployed, but admin actions only work for users whose Firestore profile has `role: "admin"`.

---

## 17. Running the Frontend

In development, `server.ts` serves both the Express `/api/v1/*` API and the Vite HMR frontend on a single origin (`http://localhost:3000`).

To compile frontend static assets only (`dist/`):

```bash
npm run build
```

---

## 18. Running the Backend

### Development Mode (Express + Vite HMR)

```bash
npm run dev
```

### Production Mode (Compiled Node Server)

```bash
npm run build
npm start
```

Verify the server is running:

```bash
curl http://localhost:3000/api/v1/health
```

---

## 19. Testing Instructions

```bash
# Run TypeScript strict type check
npm run lint

# Run unit, API integration, concurrency, RBAC, and Express E2E tests
npm test
```

Current automated suite (`7` test files, `57` tests passing):
- `src/lib/__tests__/conflictSolver.test.ts` — Overlap detection, adjacent slots, past-time checks, sister rooms
- `src/auth/__tests__/rbac.test.ts` — Role checks & booking state transition rules
- `src/utils/__tests__/roomStatus.test.ts` — Live occupancy calculation (`available`, `reserved_soon`, `occupied`)
- `src/server/__tests__/aiRecommend.test.ts` — Allocator validation & capacity/feature scoring
- `src/server/__tests__/concurrency.test.ts` — Parallel booking mutex, turnover buffer, maintenance windows, holiday blackouts
- `src/server/__tests__/api.test.ts` — Controllers, capacity checks, approval conflict revalidation, 401/403 RBAC
- `src/server/__tests__/e2eHttpFlow.test.ts` — Full Express HTTP pipeline flow (unauth rejection -> room search -> pending request -> admin approval -> conflict 409 -> AI exclusion -> cancel -> slot freed)

---

## 20. Deployment Instructions (Vercel)

1. Push the repository to GitHub (`main` branch).
2. Import the project into **Vercel**:
   - Framework Preset: `Vite` (auto-detected from `vercel.json`)
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Add **Environment Variables** in Vercel Project Settings:
   - `NODE_ENV=production`
   - `ADMIN_EMAILS=your-admin@iitbhu.ac.in`
   - `CAMPUS_TIMEZONE=Asia/Kolkata`
   - *(Recommended)* `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - *(Required for Firestore mode)* `FIREBASE_SERVICE_ACCOUNT`
   - *(Optional)* `GEMINI_API_KEY`, `GEMINI_MODEL=gemini-2.5-flash`
4. Verify `vercel.json` routes `/api/v1/(.*)` to `/api/v1?__path=$1` (handled by `api/v1.ts`) and `/api/health` + `/api/ai/recommend` cleanly without falling back to `index.html`.
5. In **Firebase Console -> Authentication -> Settings -> Authorized Domains**, add `smart-room-schedular.vercel.app`.
6. Deploy and verify `https://smart-room-schedular.vercel.app/api/v1/health` returns JSON (`"status": "ok"`).

---

## 21. API Endpoint Reference

All protected routes require `Authorization: Bearer <Firebase ID Token>`.

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/v1/health` | Public | Service status, active `storageMode`, AI config state |
| `GET` | `/api/v1/config` | Public | Institutional hours, policies, buildings, departments, holidays |
| `GET` | `/api/v1/rooms` | Public | Filter rooms by date/time availability, capacity, building, dept, type, equipment |
| `GET` | `/api/v1/rooms/availability` | Public | Hourly availability matrix across rooms |
| `GET` | `/api/v1/rooms/:id` | Public | Single room details + upcoming bookings + maintenance blocks |
| `GET` | `/api/v1/auth/me` | Authenticated | Authoritative user profile & server role |
| `POST` | `/api/v1/auth/sync` | Authenticated | Syncs user profile safely (`student` / `faculty` only) |
| `GET` | `/api/v1/bookings/schedule` | Authenticated | Active schedule bookings & maintenance blocks |
| `GET` | `/api/v1/bookings/my` | Authenticated | User's bookings across all statuses (paginated) |
| `POST` | `/api/v1/bookings` | Authenticated | Create booking (server validates & enforces atomic conflict lock) |
| `PATCH` | `/api/v1/bookings/:id/cancel` | Owner / Admin | Cancel `Pending` or `Approved` booking and free slot |
| `GET` | `/api/v1/bookings/export/:id` | Public | Download `.ics` iCalendar event file |
| `POST` | `/api/v1/ai/recommend` | Authenticated | Availability-aware room allocation recommendations |
| `GET` | `/api/v1/admin/analytics` | Admin | Real DB counts, utilization, and audit logs |
| `GET` | `/api/v1/admin/bookings` | Admin | Search/filter all bookings |
| `PATCH` | `/api/v1/admin/bookings/:id/approve` | Admin | Revalidates conflicts atomically and approves pending request |
| `PATCH` | `/api/v1/admin/bookings/:id/reject` | Admin | Rejects pending request with reason |
| `POST` / `PATCH` / `DELETE` | `/api/v1/admin/rooms` | Admin | Create, update, status-toggle, or safely deactivate rooms |
| `GET` / `POST` / `DELETE` | `/api/v1/admin/maintenance` | Admin | Schedule or remove room maintenance windows |
| `PATCH` | `/api/v1/admin/config` | Admin | Update institutional rules, buildings, departments, holidays |
| `GET` / `PATCH` | `/api/v1/admin/users` | Admin | List users and assign roles |

---

## 22. Security & Access-Control Overview

- **Cryptographic Token Verification:** `/api/v1/*` verifies Firebase ID Tokens (RS256 signature, issuer, audience, expiration) via Google's rotating X.509 public keys (`src/server/firebaseAuthVerify.ts`).
- **No Client Role Trust:** Client-sent role headers (`x-user-role`) are ignored outside `NODE_ENV=test`, and unsigned tokens are rejected. Roles are read server-side from the database.
- **No Hardcoded Passwords:** Demo password autofill buttons and sandbox auth bypasses have been removed from source code.
- **Firestore & Supabase Enforcement:** `firestore.rules` blocks client self-promotion to `admin` and blocks direct non-admin approval writes; Supabase RLS + PostgreSQL GiST exclusion constraints provide database-level defense in depth.

---

## 23. Screenshots & UI Walkthrough

Key screens available in the deployed application (`https://smart-room-schedular.vercel.app/`):
- **Split-Screen Login & Registration:** Clean emerald/white authentication view with password strength checks and Google Sign-In.
- **Dashboard:** Live counts (Total Active Rooms, Available Right Now, Pending Requests, Today's Bookings), slot availability search, Today's Schedule, and Recent Activity.
- **Rooms Directory:** Multi-filter search (`Date`, `Time`, `Capacity`, `Building`, `Department`, `Room Type`, `Equipment`) displaying live slot availability badges.
- **Campus Schedule:** Interactive Daily Matrix, Weekly View, and Room Agenda with clickable booking details and maintenance blocks.
- **Admin Console:** Approvals queue with Approve/Reject modals, Room CRUD + Maintenance Scheduler, Institutional Policy Editor, and User Role Management.

---

## 24. Troubleshooting

| Issue | Likely Cause | Fix |
|---|---|---|
| `/api/v1/*` returns HTML `<!doctype html>` on Vercel | Missing `api/v1.ts` or wrong `vercel.json` rewrite | Ensure `api/v1.ts` exists and `vercel.json` excludes `/api/` from `/index.html` fallback |
| `401 UNAUTHORIZED` when booking | Expired Firebase token or unauthenticated client | Sign out and sign back in; verify Firebase Authorized Domains includes your deployment domain |
| `403 FORBIDDEN` on Admin endpoints | Signed-in email not promoted to `admin` | Add email to `ADMIN_EMAILS` env var in Vercel / `.env` or promote via an existing admin |
| Google Sign-In blocked by domain error | Vercel domain missing in Firebase Console | Add `smart-room-schedular.vercel.app` in Firebase Console -> Auth -> Settings -> Authorized Domains |
| `DATABASE_PERMISSION_DENIED` when booking or in Admin panel | Server has no Firestore access of its own, or `firestore.rules` not deployed | Set `FIREBASE_SERVICE_ACCOUNT`, run `firebase deploy --only firestore:rules`, then redeploy |
| Booking rejected with `409 Conflict` | Overlapping `Approved` booking or maintenance window | Select a sister room suggested in the conflict alert or check the Schedule grid |

---

## 25. Future Scope

- Automated email/SMTP dispatch on booking submission, approval, rejection, and cancellation (SMTP variables currently optional; calendar `.ics` & Google Calendar URLs are active)
- Recurring weekly semester timetable imports (CSV/JSON bulk course schedule loader)
- Live browser E2E CI workflow (Playwright) against preview deployments
- Two-way Google Calendar webhook synchronization

---

## 26. Contribution Guidelines

1. Fork the repository and create a feature branch (`git checkout -b feat/your-feature`).
2. Follow TypeScript strict types and keep business rules enforced on the backend (`/api/v1/*`).
3. Add or update Vitest coverage for any availability, validation, or API changes.
4. Run `npm run lint && npm test && npm run build` locally before opening a Pull Request.

---

## 27. License

This project is open-source software licensed under the **MIT License**. See repository files or `package.json` for details.
