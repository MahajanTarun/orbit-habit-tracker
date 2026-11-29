# Orbit Native OS Widgets (macOS, Ubuntu, Windows, Android)

All native widgets connect securely to your **Private GitHub Gist** (`orbit-tracker-data.json`) using a local environment file (`~/.orbit_env`) that is never committed to git.

## 1. Create `~/.orbit_env` (One-Time)
```bash
cat << 'EOF' > ~/.orbit_env
ORBIT_GH_TOKEN=ghp_your_token_here
EOF
chmod 600 ~/.orbit_env
```

## 2. macOS — SwiftBar Menu-Bar Widget
1. Install [SwiftBar](https://swiftbar.app/) (`brew install --cask swiftbar`).
2. Copy or symlink `widgets/macos/orbit.1m.py` into your SwiftBar plugins folder and make it executable:
   ```bash
   chmod +x widgets/macos/orbit.1m.py
   ln -sf "$(pwd)/widgets/macos/orbit.1m.py" ~/Documents/SwiftBar/orbit.1m.py
   ```
3. Your macOS menu bar now shows your **Current / Next task** in the background and lists **Today's Habits** in the dropdown.

## 3. Ubuntu / Linux — GNOME Argos Menu-Bar Widget
1. Install the **Argos** GNOME Shell extension.
2. Symlink `widgets/macos/orbit.1m.py` (uses the exact same BitBar/SwiftBar output format!) into `~/.config/argos/orbit.1m.py`:
   ```bash
   chmod +x widgets/macos/orbit.1m.py
   mkdir -p ~/.config/argos
   ln -sf "$(pwd)/widgets/macos/orbit.1m.py" ~/.config/argos/orbit.1m.py
   ```

## 4. Windows — System Tray Widget
Run `widgets/windows/orbit_tray.ps1` (add a shortcut to `shell:startup` to run automatically in the background on login):
```powershell
powershell -WindowStyle Hidden -ExecutionPolicy Bypass -File widgets\windows\orbit_tray.ps1
```

## 5. Android — Termux:Widget / KWGT
- **Termux**: See `widgets/android/orbit_termux_widget.sh` (creates a persistent notification or home-screen widget shortcut via `Termux:Widget`).
- **KWGT**: See `widgets/android/kwgt_setup.md` for formulas to display your Current/Next task natively on your Android home screen.
