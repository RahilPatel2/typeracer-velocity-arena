# TypeRacer: Velocity Arena

A modern, responsive typing speed and competitive car-racing web game built with **React 19**, **TypeScript**, **Vite 8**, **Tailwind CSS v4**, **Framer Motion**, **Web Audio API**, **Express 5**, and **Socket.IO 4**.

No login, signup, or user account required — the app opens directly to the dashboard, and all personal records, statistics, content history, and garage customizations are stored locally in browser storage (`localStorage` and `IndexedDB`).

## Game Modes

- **Typing Speed Test (Paragraph & Words)**: Timed tests (`15s`, `30s`, `60s`, `120s`, or custom duration) with selectable `1–10` logical paragraph lines, difficulty filters (`All`, `Easy`, `Medium`, `Hard`), live WPM/CPM/accuracy/consistency telemetry, sliding cursor, and WPM progression chart.
- **Single Word Typing**: Distraction-free one-word-at-a-time mode with `3–7` letter or mixed word lengths (1,186 exact-length words), instant word advancement, and per-word speed/accuracy analytics.
- **Letter Reflex**: Reaction-speed mode displaying one alphabet letter at a time with independent per-letter duration (`0.5s–5s`) and overall session duration, uppercase/lowercase/mixed options, confusing-letter exclusion (`I, l, O`), custom alphabet selection, and LPM/reaction-time analytics.
- **Velocity Race Arena (Universal Racing System)**: Every typing mode supports both **Practice** and **Race** modes on a unified multi-lane racing track:
  - **Paragraph Racing** (`1–10` lines, DSA definitions)
  - **Single Word Racing** (`3–7` letters or mixed, shared sequence)
  - **Letter Reflex Racing** (`0.5s–5s` letter window, shared letter stream)
  - **Custom Typing Racing** (single sub-format or multi-stage Paragraph → Words → Letters)
- **Typing Race (Solo Ghost Pace)**: Race your Personal Best Ghost car (or pace car) from Position A to Position B.
- **Play Against Bots**: Race `1–7` AI opponents with 7 distinct racing personalities (`Consistent Racer`, `Speed Demon`, `Slow Starter`, `Aggressive Racer`, `Unpredictable Racer`, `Accuracy Specialist`, `Comeback Racer`) across 5 calibrated difficulty tiers.
- **Private Rooms (Real-Time Socket.IO)**: Create or join rooms using 6-character codes or shareable invite links (`?room=CODE`), select mode (`Paragraph`, `Single Word`, `Letter Reflex`, `Custom`), configure line counts and DSA difficulty, manage lobby readiness, and race on synchronized shared content.
- **Online Multiplayer**: Shown on the dashboard as **Coming Soon** (disabled).
- **Analytics & Garage**: Detailed mode breakdowns, WPM/accuracy charts, and 8 customizable top-down SVG racing cars (`Valkyrie GT`, `Apex F1`, `Phantom Drift`, `Volt LMP`, `Cobalt Muscle`, `Stratos Rally`, `Nebula Cyber`, `Titan V12`).

## Calibrated Difficulty Tiers

Centralized in `src/engine/difficultyConfig.ts`:

| Difficulty | Target WPM | Equivalent LPM | Accuracy Target |
| --- | --- | --- | --- |
| **Beginner** | `10–12` WPM | `50–60` LPM | `85–92%` |
| **Easy** | `25` WPM | `125` LPM | `90–95%` |
| **Medium** | `35–40` WPM | `175–200` LPM | `93–97%` |
| **Hard** | `50–70` WPM | `250–350` LPM | `95–98%` |
| **Expert** | `80–100` WPM | `400–500` LPM | `97–99%` |

## DSA Definition Content Library

All paragraph practice, race, bot, and private-room modes draw exclusively from three separate, non-repeating Data Structures & Algorithms definition libraries compiled by `scripts/build_dsa_library.mjs`:

- **Easy**: `361` unique definitions · `320` passages (`32` each for `1–10` lines)
- **Medium**: `360` unique definitions · `320` passages (`32` each for `1–10` lines)
- **Hard**: `343` unique definitions · `320` passages (`32` each for `1–10` lines)
- **Total**: **`1,064` globally unique ASCII-clean DSA definitions** across **`960` passages** (`src/data/libraries/*DsaLibrary.json`) plus `300` indexed entries in `src/data/dsaParagraphPool.json`.
- Persistent non-repetition tracks used paragraph IDs, content hashes, and line hashes in `IndexedDB` + `localStorage`.

## Racing & Ranking Engine

Centralized in `src/engine/raceCore.ts`:

- Authoritative real-time rankings by finish state, finish timestamp, race progress, and deterministic tie-breaking.
- Distinct race outcomes: `YOU WON!` (1st place), `YOU FINISHED 2ND/3RD/4TH!...`, `YOU LOST!` (last place), and `TIME'S UP!` (incomplete when timer expires).
- Synchronized bot simulation using monotonic elapsed-time stepping across all racing modes.

## Tech Stack

- **Frontend**: React 19, TypeScript 7, Vite 8, Tailwind CSS v4, Framer Motion, Lucide React, Web Audio API
- **Backend**: Node.js, Express 5, Socket.IO 4
- **Storage**: Browser `localStorage` & `IndexedDB` (no account/database required)

## Installation & Local Development

```bash
npm install
npm run dev
```

- Frontend: `http://localhost:5173`
- Socket.IO Server: `http://localhost:3001` (health check: `http://localhost:3001/api/health`, room lookup: `http://localhost:3001/api/rooms/:code/exists`)

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Starts Vite frontend (`5173`) and Node/Socket.IO server (`3001`) concurrently |
| `npm run dev:client` | Starts only the Vite frontend |
| `npm run dev:server` | Starts only the Node/Socket.IO backend |
| `npm run typecheck` | Runs `tsc --noEmit` type checking |
| `npm test` | Runs the Vitest unit test suite |
| `npm run test:watch` | Runs Vitest in watch mode |
| `npm run format:check` | Checks formatting with Prettier |
| `npm run build` | Type-checks and builds production bundle into `dist/` |
| `npm run preview` | Previews the production Vite build |
| `npm start` | Serves both `dist/` and Socket.IO from Node on `PORT` |

To regenerate and validate the DSA libraries from source concept modules:

```bash
node scripts/build_dsa_library.mjs
```

## Environment Variables (Optional)

See `.env.example`:

- `VITE_SOCKET_URL`: Frontend Socket.IO server URL when frontend and backend are hosted separately.
- `PORT`: Backend server port (defaults to `3001`).
- `CLIENT_ORIGIN`: Allowed CORS origin(s) for Socket.IO (comma-separated).
