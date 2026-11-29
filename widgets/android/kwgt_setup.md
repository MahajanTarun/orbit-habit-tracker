# Native Android Home Screen Widget (KWGT + Private GitHub Gist)

Because Orbit syncs your data to a **Private GitHub Gist** (`orbit-tracker-data.json`), you can display your **Current Task**, **Next Task**, and **Today's Habits** natively on your Android home screen using **KWGT** (or **Tasker + KWGT**).

## Option A: KWGT + Termux / Tasker (Recommended)
1. **Fetch Private Gist JSON in Background** (using Tasker's `HTTP Request` or Termux cron):
   - Method: `GET`
   - URL: `https://api.github.com/gists/<YOUR_GIST_ID>`
   - Headers:
     - `Authorization: Bearer <YOUR_GITHUB_PAT>`
     - `Accept: application/vnd.github+json`
   - Save the parsed `files["orbit-tracker-data.json"].content` to `/sdcard/orbit.json` (or pass `NOW` / `NEXT` / `HABITS` variables directly to KWGT via Tasker's **KWGT Send Variable** plugin!).
2. **Display in KWGT**:
   - Add a **KWGT 4×2** widget to your Android home screen.
   - Add 3 Text elements:
     - **Header**: `Orbit · $df(EEE, MMM d)$`
     - **Current**: `$br(tasker, orbit_now)$` (or `$wg("file:///sdcard/orbit.json", json, .dailyHabits[0].title)$`)
     - **Next**: `$br(tasker, orbit_next)$`
   - Set **Touch Action → Open Link**:
     `https://mahajantarun.github.io/orbit-habit-tracker/?widget=1`

## Option B: Zero-Setup Android Home Screen Widget Shortcut
1. Open `https://mahajantarun.github.io/orbit-habit-tracker/` in **Chrome on Android** and tap **Install app**.
2. Long-press the **Orbit** icon on your home screen → drag **Mini Widget** (`?widget=1`) onto your home screen for 1-tap access to the live analog clock + quick habit checklist.
