# ARC 616 — Strength, Visual Analytics & Physique Evolution Command Centre

> **Forge Strength. Track Progress. Command Your Evolution.**

ARC 616 is a **mobile-first, offline-first Progressive Web App (PWA)** engineered for one-handed gym execution, 8-day microcycle training (`ARC 616`), visual telemetry, and resilient Google Sheets cloud persistence.

---

## Core Capabilities

### 1. Mobile-First Gym Ergonomics (360px–430px First)
- **Fixed 5-Tab Bottom Navigation:** `Home`, `Train`, `ARC 616`, `Analytics`, `More` (opens Anatomy Map, Exercise Armoury, Recovery Engine, Barbell Plate Calculator, and Athlete Profile/Cut HUD).
- **One-Handed Thumb Controls:** ≥48×48px touch targets, oversized weight/rep steppers (`-2.5`, `+2.5`, `-1`, `+1`), swipe-right to complete & swipe-left to delete sets, sticky collapsible **Rest Timer pill** with vibration/audio chime, safe-area inset support, and zero horizontal overflow.

### 2. ARC 616 — 8-Day Microcycle Training Engine
Strictly independent of Monday–Sunday calendar weeks:
- **Day 1:** Chest + Triceps
- **Day 2:** Back + Biceps
- **Day 3:** Legs
- **Day 4:** Active Recovery (Weekday/Weekend step target + mobility checklist)
- **Day 5:** Shoulders + Arm Specialization *(Priority Session)*
- **Day 6:** Posterior Chain + Core
- **Day 7:** Upper Body + Arm Specialization *(Priority Session)*
- **Day 8:** Complete Recovery (Readiness audit & cycle prep)

Includes elbow-friendly exercise substitutions, editable sets/rep ranges/rest/RPE/RIR, arm volume distribution governance, automatic fatigue/deload guards, and medical-safety alerts if pain, dizziness, or unusual symptoms are reported.

### 3. Visual Diagrams, Interactive Graphs & Side-by-Side Comparisons
- **Interactive SVG Diagrams:**
  1. **8-Day Microcycle Radial Ring** (colour-coded arcs, active day glow, completion ticks, tap-to-inspect).
  2. **Front & Rear Anatomical Muscle Map** (clickable muscles across `Volume`, `Frequency`, `Recovery`, and `Historical` heatmap modes).
  3. **Live Barbell Plate Loading Diagram** (real-time colour-coded sleeve visualizer per side).
  4. **Arc-Reactor Goal Gauge** (115 kg → 85 kg cut progress, remaining weeks, daily protein & calorie rings).
- **Recharts Mobile Telemetry:**
  1. Body-Weight Trajectory (7-day rolling average vs. linear target curve to 85 kg by July 31, 2027) + 14-day plateau detector.
  2. Strength Progression & Estimated 1RM (Epley & Brzycki) with PR milestone markers.
  3. Cycle Volume Bar Chart (metric tons & hard sets per ARC 616 cycle).
  4. Muscle Group Distribution Radar Chart.
  5. Recovery & Readiness Trend Area Chart (Sleep vs. Soreness vs. Readiness).
  6. Macro & Step Compliance Stacked Bar Chart.
- **Side-by-Side Comparisons:**
  1. Previous Session vs. Current Session inline deltas (`+2.5 kg`, `+1 rep`, `+140 kg vol`, `=`, `-`).
  2. Cycle-over-Cycle Comparator (compare any two ARC 616 cycles).
  3. Physique Tape Start Date vs. Current Date comparator.
  4. Arm Specialization Balance Comparator (Triceps vs. Biceps vs. Brachialis vs. Forearms vs. Side Delts).
  5. Diet Baseline vs. Optimized Target Comparator with toggleable protein swaps (e.g., egg whites + 2nd Nakpro Whey scoop).

### 4. Offline-First Architecture & Sync Resilience
- **Local-First IndexedDB (`idb`):** Every mutation writes immediately to IndexedDB and enqueues an idempotent sync record (UUIDv4 `id`, integer `version`, ISO `updatedAt`).
- **PWA App Shell (`vite-plugin-pwa`):** Full offline caching and Add-to-Home-Screen installability.
- **Verified Connectivity:** Never trusts `navigator.onLine` alone — actively pings the configured endpoint, auto-syncs on startup, `online`, `visibilitychange`, and Background Sync API, retries with exponential backoff, and flags version conflicts instead of silently overwriting newer server records.

---

## Local Development Setup

```bash
# 1. Install dependencies
npm install

# 2. Start local dev server
npm run dev

# 3. Typecheck & build production PWA bundle
npm run build

# 4. Preview production PWA locally (with Service Worker)
npm run preview
```

---

## Google Sheets Cloud Persistence Setup (10 Tabs)

ARC 616 uses a **Google Apps Script Web App** bound to your private Google Sheet so no private credentials or API keys ever touch frontend code.

### Required 10 Spreadsheet Tabs (Auto-Created)
1. `USER_PROFILE`
2. `WORKOUT_HISTORY`
3. `EXERCISE_LIBRARY`
4. `WORKOUT_SETS`
5. `ROUTINES`
6. `PERSONAL_RECORDS`
7. `BODY_METRICS`
8. `PROGRESS_PHOTOS` *(stores private Google Drive links/metadata only — never raw images in cells)*
9. `RECOVERY_LOG`
10. `SYNC_LOG`

### Step-by-Step Apps Script Deployment
1. Open [Google Sheets](https://sheets.new) and create a spreadsheet named **`ARC 616 Command Centre DB`**.
2. Go to **Extensions → Apps Script**.
3. Replace the default `Code.gs` contents with [`google-apps-script/Code.gs`](./google-apps-script/Code.gs) from this repository and save.
4. *(Recommended Security)* Open **Project Settings → Script Properties → Add script property**:
   - Property: `ARC616_TOKEN`
   - Value: any strong secret passphrase you choose.
5. In the editor toolbar, select **`initializeArc616Spreadsheet`** and click **Run** once (authorize permissions when prompted). This creates and styles all 10 tabs automatically.
6. Click **Deploy → New deployment → Web app**:
   - **Execute as:** `Me`
   - **Who has access:** `Anyone` *(protected by your `ARC616_TOKEN`)*
7. Copy the deployed **Web App URL** (`https://script.google.com/macros/s/.../exec`).
8. In ARC 616, tap the **Sync Pill** in the top-right header, paste the Web App URL and your optional `ARC616_TOKEN`, and tap **Save Endpoint**.

---

## Backup & Cross-Device Restoration

### Restore from Google Sheets (New Phone / Cleared Browser)
1. Open ARC 616 on your new phone/browser.
2. Tap the **Sync Pill** → enter your Google Apps Script Web App URL + `ARC616_TOKEN` → tap **Save Endpoint**.
3. Tap **Restore from Sheets**. All 10 tabs merge idempotently into local IndexedDB with zero duplicates.

### Offline File Backup (JSON & CSV)
- Tap the **Sync Pill** → **Export JSON** for a complete 10-table restorable snapshot, or **Export CSV** for spreadsheet analysis.
- Tap **Import JSON** at any time (even completely offline) to restore or merge a saved snapshot.

---

## Deploying ARC 616 Online (HTTPS Required for PWA)

### Option A: Vercel (Recommended — 60 Seconds)
1. Push this repository to GitHub.
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. Keep Vite defaults:
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Click **Deploy**. Open the HTTPS URL on your phone and tap **Add to Home Screen**.

### Option B: GitHub Pages
1. In `vite.config.ts`, `base: './'` is already configured for subpath-safe static hosting.
2. Run `npm run build` and publish the `dist/` folder via GitHub Actions (`actions/deploy-pages`) or `gh-pages`.
3. Visit `https://<username>.github.io/<repo>/` on mobile Chrome/Safari and install as a standalone PWA.
