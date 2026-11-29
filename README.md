# Orbit — Minimalist Habit & Task Tracker PWA

A single-user, zero-dependency **Vanilla HTML/CSS/JS** Progressive Web App (PWA) inspired by circular habit trackers and styled with a clean `shadcn/ui` aesthetic.

## Features
- **Circular Monthly Habit Tracker**: Concentric rings for daily habits and radial sectors for days 1–31, with `Month Of` center display and click-to-check cells.
- **Weekly & Monthly Goals**: `W1–W5` weekly goal matrix and monthly goal checklist.
- **Daily & Weekly Schedules**: Time-blocked tasks and scheduled habits with completion tracking.
- **Full-Size Live Analog Clock**: Real-time analog dial with schedule arcs, **Current** task/habit progress, **Next** task countdown, and fullscreen mode.
- **Reminders & Alerts**: Browser Notifications API, in-app toast banners, and gentle Web Audio chime.
- **Printable Paper Tracker**: Clean black-and-white `@media print` sheet (supports both current progress and blank paper templates).
- **Self-Contained JSON Storage**: Stored in `localStorage` (`orbit_tracker_v1`) with one-click JSON Export/Import backup.

## Run Locally (macOS, Ubuntu, Windows)
- **macOS / Ubuntu**:
  ```bash
  ./start.sh
  ```
- **Windows**: Double-click `start.bat` (or run `start.bat` in Command Prompt).
- Opens `http://localhost:4173` automatically. You can also click **Install App** in Chrome/Edge to install it as a standalone desktop app.
- *(Fallback: opening `index.html` directly in any browser also works for tracking, clock, and printing, though PWA installation and Service Worker offline caching require `http://localhost` or HTTPS.)*

## Run Directly on Android
1. **Same Wi-Fi**: Run `./start.sh` (or `start.bat`) on your laptop (it binds to `0.0.0.0:4173`), then open `http://<your-laptop-ip>:4173` in Chrome on Android and tap **Add to Home screen / Install app**.
2. **Or host statically** (GitHub Pages, Netlify, Cloudflare Pages) over HTTPS and tap **Install app** in Android Chrome for full offline PWA support.
