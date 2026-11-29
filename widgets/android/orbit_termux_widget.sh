#!/data/data/com.termux/files/usr/bin/bash
# Orbit Android Termux:Widget / Notification Script
# Place in ~/.shortcuts/orbit_status.sh (with Termux:Widget installed)
# Requires: pkg install python termux-api
# Reads ORBIT_GH_TOKEN from ~/.orbit_env

set -e
[ -f "$HOME/.orbit_env" ] && . "$HOME/.orbit_env"

if [ -z "$ORBIT_GH_TOKEN" ]; then
  echo "Set ORBIT_GH_TOKEN in ~/.orbit_env"
  exit 1
fi

SUMMARY=$(python3 - << 'EOF'
import datetime, json, os, urllib.request

token = os.environ["ORBIT_GH_TOKEN"]
gist_id = os.environ.get("ORBIT_GIST_ID")

def gh_get(url):
    req = urllib.request.Request(url, headers={
        "Accept": "application/vnd.github+json",
        "Authorization": f"Bearer {token}",
        "User-Agent": "Orbit-Android-Widget"
    })
    with urllib.request.urlopen(req, timeout=10) as r:
        return json.loads(r.read().decode("utf-8"))

if not gist_id:
    gists = gh_get("https://api.github.com/gists?per_page=50")
    match = next((g for g in gists if not g.get("public") and "orbit-tracker-data.json" in (g.get("files") or {})), None)
    gist_id = match["id"]

data = json.loads(gh_get(f"https://api.github.com/gists/{gist_id}")["files"]["orbit-tracker-data.json"]["content"])
now = datetime.datetime.now()
today = now.strftime("%Y-%m-%d")
now_min = now.hour * 60 + now.minute

items = []
for h in data.get("dailyHabits") or []:
    if h.get("time"):
        hh, mm = map(int, h["time"].split(":"))
        items.append(("Habit", h["title"], hh*60+mm, int(h.get("durationMin") or 30)))
for t in data.get("dailyTasks") or []:
    if t.get("date") == today and t.get("time"):
        hh, mm = map(int, t["time"].split(":"))
        items.append(("Task", t["title"], hh*60+mm, int(t.get("durationMin") or 30)))

items.sort(key=lambda x: x[2])
cur = next((x for x in items if x[2] <= now_min < x[2]+x[3]), None)
nxt = next((x for x in items if x[2] > now_min), None)
done_h = sum(1 for h in (data.get("dailyHabits") or []) if (h.get("checks") or {}).get(today))
tot_h = len(data.get("dailyHabits") or [])

now_str = f"NOW: {cur[1]} ({cur[0]})" if cur else "NOW: Free Time"
nxt_str = f"NEXT: {nxt[1]} at {nxt[2]//60:02d}:{nxt[2]%60:02d}" if nxt else "NEXT: None"
print(f"{now_str}\n{nxt_str}\nHabits: {done_h}/{tot_h}")
EOF
)

if command -v termux-notification >/dev/null 2>&1; then
  termux-notification --id orbit-status --title "Orbit Tracker" --content "$SUMMARY" --action "am start -a android.intent.action.VIEW -d 'https://mahajantarun.github.io/orbit-habit-tracker/?widget=1'"
else
  echo "$SUMMARY"
fi
