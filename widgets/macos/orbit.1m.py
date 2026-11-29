#!/usr/bin/env python3
"""Orbit macOS SwiftBar Menu-Bar Widget (refreshes every 1m).
Reads ORBIT_GH_TOKEN (and optional ORBIT_GIST_ID / ORBIT_URL) from ~/.orbit_env.
"""

import datetime
import json
import os
import urllib.request

GIST_FILENAME = "orbit-tracker-data.json"
DEFAULT_APP_URL = "https://mahajantarun.github.io/orbit-habit-tracker/"


def load_env():
    env_path = os.path.expanduser("~/.orbit_env")
    cfg = {}
    if os.path.exists(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                cfg[k.strip()] = v.strip().strip('"').strip("'")
    return cfg


def gh_get(url, token):
    req = urllib.request.Request(
        url,
        headers={
            "Accept": "application/vnd.github+json",
            "Authorization": f"Bearer {token}",
            "User-Agent": "Orbit-SwiftBar-Widget",
        },
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def parse_min(hhmm):
    if not hhmm or ":" not in hhmm:
        return None
    try:
        h, m = map(int, hhmm.split(":"))
        return h * 60 + m
    except ValueError:
        return None


def fmt_min(total_min):
    total_min = int(total_min) % 1440
    h, m = divmod(total_min, 60)
    ampm = "PM" if h >= 12 else "AM"
    h12 = h % 12 or 12
    return f"{h12}:{m:02d} {ampm}"


def main():
    cfg = load_env()
    token = os.environ.get("ORBIT_GH_TOKEN") or cfg.get("ORBIT_GH_TOKEN")
    gist_id = os.environ.get("ORBIT_GIST_ID") or cfg.get("ORBIT_GIST_ID")
    app_url = os.environ.get("ORBIT_URL") or cfg.get("ORBIT_URL") or DEFAULT_APP_URL

    if not token:
        print("Orbit: Setup Token | color=orange")
        print("---")
        print("Add ORBIT_GH_TOKEN=ghp_... to ~/.orbit_env")
        print(f"Open Orbit | href={app_url}")
        return

    try:
        if not gist_id:
            gists = gh_get("https://api.github.com/gists?per_page=50", token)
            match = next((g for g in gists if not g.get("public") and GIST_FILENAME in (g.get("files") or {})), None)
            if not match:
                print("Orbit: No Gist | color=gray")
                print("---")
                print("Sign in to Orbit in browser first to create your private Gist.")
                print(f"Open Orbit | href={app_url}")
                return
            gist_id = match["id"]

        gist = gh_get(f"https://api.github.com/gists/{gist_id}", token)
        content = gist["files"][GIST_FILENAME]["content"]
        data = json.loads(content)
    except Exception as exc:
        print("Orbit: Offline | color=gray")
        print("---")
        print(f"Sync error: {exc}")
        print(f"Open Orbit | href={app_url}")
        return

    now = datetime.datetime.now()
    today = now.strftime("%Y-%m-%d")
    now_min = now.hour * 60 + now.minute

    items = []
    habits = data.get("dailyHabits") or []
    for h in habits:
        sm = parse_min(h.get("time"))
        if sm is not None:
            items.append({
                "kind": "Habit",
                "title": h.get("title", "Habit"),
                "start": sm,
                "dur": int(h.get("durationMin") or 30),
                "done": bool((h.get("checks") or {}).get(today)),
            })

    for t in (data.get("dailyTasks") or []):
        if t.get("date") == today:
            sm = parse_min(t.get("time")) or 0
            items.append({
                "kind": "Task",
                "title": t.get("title", "Task"),
                "start": sm,
                "dur": int(t.get("durationMin") or 30),
                "done": bool(t.get("done")),
            })

    items.sort(key=lambda x: x["start"])

    current = None
    next_item = None
    for it in items:
        if it["start"] <= now_min < it["start"] + it["dur"]:
            current = it
        elif it["start"] > now_min and next_item is None:
            next_item = it

    if current:
        rem = max(1, current["start"] + current["dur"] - now_min)
        print(f"⏱ {current['title'][:22]} ({rem}m)")
    elif next_item:
        diff = next_item["start"] - now_min
        print(f"Next: {next_item['title'][:20]} ({diff}m)")
    else:
        print("Orbit · Free")

    print("---")
    if current:
        print(f"NOW [{current['kind']}]: {current['title']} | color=#16a34a")
        print(f"  {fmt_min(current['start'])} – {fmt_min(current['start'] + current['dur'])}")
    else:
        print("NOW: Free Time")

    if next_item:
        print(f"NEXT [{next_item['kind']}]: {next_item['title']} at {fmt_min(next_item['start'])}")

    print("---")
    done_h = sum(1 for h in habits if (h.get("checks") or {}).get(today))
    print(f"Today's Habits ({done_h}/{len(habits)})")
    for h in habits:
        mark = "✓" if (h.get("checks") or {}).get(today) else "○"
        print(f"  {mark} {h.get('title', '')} ({h.get('time', '')})")

    print("---")
    print(f"Open Widget Mode | href={app_url}?widget=1")
    print(f"Open Full Orbit | href={app_url}")
    print("Refresh | refresh=true")


if __name__ == "__main__":
    main()
