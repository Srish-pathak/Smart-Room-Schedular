# Smart Room Scheduler

An AI-driven, concurrency-safe **Smart Campus Room Scheduling and Resource Allocation Platform** developed for **Central University of Jharkhand (CUJ), Ranchi**.

Built with **React 19, TypeScript, Tailwind CSS v4, Cloud Firestore, and Google Gemini 2.5 Flash**, this platform provides real-time workspace allocation, atomic transactional double-booking prevention, interactive schedule visualizations, and an intelligent natural-language room recommendation engine.

---

## 🎓 Academic Project Information

- **Institution**: Central University of Jharkhand (CUJ), Cheri-Manatu Campus, Ranchi, Jharkhand
- **Department**: Department of Computer Science & Engineering, School of Engineering & Technology
- **Academic Context**: 7th Semester Project | 2026 (*Knowledge, Skills, Empowerment*)
- **Student Researcher**: **Srishti Pathak** (Integrated B.Tech & M.Tech in CSE — AI & Data Science | Roll No: `23190503052`)
- **Faculty Guide**: **Dr. Prashant Prashun** (Assistant Professor, Department of CSE, CUJ)
- **Presentation Deck**: Included in the repository as `Smart_Room_Scheduler_CUJ_Presentation.pptx`

---

## 🏛️ System Architecture

```mermaid
flowchart TD
    subgraph Client["Client Tier (React 19 + Tailwind v4 + Vite)"]
        UI1["1. Campus Dashboard (Live Stats & Feeds)"]
        UI2["2. Rooms Directory & Multi-Amenity Filters"]
        UI3["3. Interactive Weekly Calendar Matrix"]
        UI4["4. Smart AI Assistant (Voice & Natural Language)"]
    end

    subgraph Logic["Application & Concurrency Engine"]
        V1["Interval Sanitizer (start < end, past-time check)"]
        V2["Overlap Math (startA < endB && endA > startB)"]
        V3["Gemini 2.5 Flash Constraint Parser"]
        V4["Deterministic Algorithmic Fallback (Capacity + Amenities)"]
    end

    subgraph DataStore["Cloud Firestore (Real-Time NoSQL)"]
        D1[("rooms/ (Inventory & Specs)")]
        D2[("bookings/ (Reservation Records)")]
        D3[("room_schedules/ (Atomic Date Locks)")]
    end

    Client --> Logic
    Logic --> DataStore
    DataStore -.->|"Real-Time onSnapshot()"| Client
```

---

## 🚀 Key Core Features

### 1. 🏢 Smart Rooms Directory & Live Status Badges
- **Comprehensive Room Profiles**: Lecture halls, Turing Computing Labs, Seminar Rooms, and Conference Suites.
- **Dynamic Equipment Filtering**: Instantly filter by capacity (`3+`, `8+`, `12+`, `30+`, `60+`), Projector, Smartboard, High-Speed Wi-Fi, AC, and GPU Workstations.
- **Real-Time Reactive Badges**:
  - `🟢 Available`: Room is completely unoccupied.
  - `🟡 Reserved Soon`: Upcoming reservation begins within 15 minutes.
  - `🔴 Occupied`: In-progress meeting or lecture.

### 2. 🛡️ Atomic Concurrency Conflict Solver (`runTransaction`)
- **Mathematical Double-Booking Prevention**: Uses Firestore `runTransaction()` with deterministic schedule lock documents keyed by `room_schedules/${roomId}_${date}`.
- **Adjacent Slot Safety**: Strict interval math (`startA < endB && endA > startB`) cleanly permits adjacent back-to-back bookings (e.g. `10:00–11:00` and `11:00–12:00`) without false-positive collisions.
- **Automated Conflict Recovery (HTTP 409)**: If a room is taken, the system automatically suggests **sister rooms** on the same floor with matching amenities and calculates the **earliest open time window**.

### 3. 📅 Interactive Weekly Calendar Scheduler
- **Multi-Room Time Grid**: 7-day visual matrix with 30-minute slot granularity.
- **Click-to-Book**: Select any vacant slot to launch the booking modal with pre-filled room and timing parameters.
- **Live Reactive Sync**: Firestore snapshot listeners ensure that when any user on campus books a room, the grid updates on all connected devices in real time with zero page reloads.

### 4. 🤖 Google Gemini 2.5 Flash Room Recommendation Engine
- **Natural Language Parsing**: Accepts complex user prompts (e.g. *"Find a computer lab for 35 students with a projector tomorrow at 2 PM"*).
- **8-Second Execution Timeout**: Prevents serverless function hangs.
- **Deterministic Algorithmic Fallback**: If offline or if the API key is not configured, automatically activates a mathematical scoring model:
  $$\text{Score} = (\text{Capacity Fit} \times 40) + (\text{Amenity Match} \times 40) + (\text{Availability} \times 20)$$
  Returns the exact same structured JSON contract so the user experience is 100% resilient.

### 5. 🔐 Multi-Tier Role-Based Access Control (RBAC)
- **Student**: Instant browsing, search, and booking requests.
- **Faculty**: Priority booking status and multi-hour reservations.
- **Admin**: Exclusive write access to room inventory, slot cancellations, and append-only audit trail logging.

---

## 🛠️ Technology Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend Framework** | **React 19** (Concurrent features & hooks) |
| **Language** | **TypeScript** (Strict mode, 100% type safety) |
| **Styling** | **Tailwind CSS v4** via `@tailwindcss/vite` |
| **Animations** | **Motion** (`motion/react`) |
| **Visualizations** | **Recharts** (Campus space utilization charts) |
| **Icons** | **Lucide React** |
| **Database & Auth** | **Firebase Cloud Firestore & Firebase Auth** |
| **AI Integration** | **Google Gemini 2.5 Flash** (`@google/genai`) |
| **Testing Suite** | **Vitest v5.1.1** (39/39 passing tests) |
| **Runtime & Deployment** | **Node.js, Express, Vercel Serverless, Docker** |

---

## 🧪 Automated Testing & Verification

The project includes unit and integration tests covering conflict edge cases, AI recommendations, and RBAC transitions:

```bash
npm test
```

### Test Results:
```text
✓ src/auth/__tests__/rbac.test.ts (10 tests)
✓ src/server/__tests__/aiRecommend.test.ts (9 tests)
✓ src/lib/__tests__/conflictSolver.test.ts (15 tests)
✓ src/utils/__tests__/roomStatus.test.ts (5 tests)

Test Files  4 passed (4)
Tests       39 passed (39)
Duration    1.42s
```

- **TypeScript Compilation (`tsc --noEmit`)**: 0 errors.
- **Production Build (`npm run build`)**: Bundled client (`dist/`) and server (`dist/server.cjs`) cleanly.

---

## 🚀 Getting Started (Local Development)

### 1. Prerequisites
- **Node.js** (v18 or higher)
- **npm** (v9 or higher)

### 2. Clone the Repository
```bash
git clone https://github.com/Srish-pathak/Smart-Room-Schedular.git
cd Smart-Room-Schedular
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Configure Environment Variables
Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Provide your Firebase and Gemini credentials (optional for fallback mode):
```env
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-2.5-flash
PORT=3000
```

### 5. Run Development Server
```bash
npm run dev
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

### 6. Run Production Build & Tests
```bash
# Run unit and integration tests
npm test

# Type-check TypeScript
npm run lint

# Compile production bundle
npm run build
```

---

## 📄 License & Attribution

Developed by **Srishti Pathak** (Roll No: `23190503052`) under the guidance of **Dr. Prashant Prashun**, Department of Computer Science & Engineering, **Central University of Jharkhand**, Ranchi.
