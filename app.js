(() => {
  'use strict';

  const STORAGE_KEY = 'orbit_tracker_v1';
  const GH_AUTH_KEY = 'orbit_gh_auth_v1';
  const OWNER_GITHUB_LOGIN = 'mahajantarun';
  const GIST_FILENAME = 'orbit-tracker-data.json';
  const GIST_DESC = 'Orbit Habit & Task Tracker Data';
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const HABIT_COLORS = [
    '#18181b', '#2563eb', '#16a34a', '#d97706',
    '#dc2626', '#7c3aed', '#0891b2', '#db2777'
  ];

  const pad2 = (n) => String(n).padStart(2, '0');
  const toISODate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const toMonthKey = (y, m) => `${y}-${pad2(m + 1)}`;
  const daysInMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  const uid = () => Math.random().toString(36).slice(2, 10);

  function parseTimeToMinutes(hhmm) {
    if (!hhmm || !hhmm.includes(':')) return null;
    const [h, m] = hhmm.split(':').map(Number);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  }

  function formatMinutes(totalMin) {
    const wrapped = ((totalMin % 1440) + 1440) % 1440;
    const h = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    const period = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${pad2(m)} ${period}`;
  }

  function createSvgEl(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function buildSampleData() {
    const now = new Date();
    const today = toISODate(now);
    const mk = toMonthKey(now.getFullYear(), now.getMonth());
    const d1 = toISODate(new Date(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - 2)));
    const d2 = toISODate(new Date(now.getFullYear(), now.getMonth(), Math.max(1, now.getDate() - 1)));

    return {
      dailyHabits: [
        { id: uid(), title: 'Morning Hydration & Stretch', time: '07:00', durationMin: 20, reminder: true, color: '#2563eb', checks: { [d1]: true, [d2]: true } },
        { id: uid(), title: 'Deep Work Session', time: '09:30', durationMin: 90, reminder: true, color: '#18181b', checks: { [d1]: true, [today]: true } },
        { id: uid(), title: 'Midday Walk', time: '12:30', durationMin: 30, reminder: true, color: '#16a34a', checks: { [d2]: true } },
        { id: uid(), title: 'Read 20 Pages', time: '18:00', durationMin: 30, reminder: true, color: '#7c3aed', checks: { [d1]: true, [d2]: true } },
        { id: uid(), title: 'Workout / Mobility', time: '19:00', durationMin: 45, reminder: true, color: '#d97706', checks: { [d1]: true } },
        { id: uid(), title: 'Plan Tomorrow & Journal', time: '21:30', durationMin: 15, reminder: true, color: '#0891b2', checks: { [d2]: true } }
      ],
      dailyTasks: [
        { id: uid(), date: today, title: 'Review weekly priorities', time: '11:00', durationMin: 30, reminder: true, done: true },
        { id: uid(), date: today, title: 'Clear inbox & messages', time: '14:00', durationMin: 30, reminder: true, done: false },
        { id: uid(), date: today, title: 'Prepare dinner & tidy desk', time: '20:00', durationMin: 40, reminder: true, done: false }
      ],
      weeklyGoals: [
        { id: uid(), month: mk, title: 'Complete 4 workouts', weeks: { w1: true, w2: true, w3: false, w4: false, w5: false } },
        { id: uid(), month: mk, title: 'Zero missed deep-work blocks', weeks: { w1: true, w2: false, w3: false, w4: false, w5: false } },
        { id: uid(), month: mk, title: 'Weekly review every Sunday', weeks: { w1: true, w2: true, w3: false, w4: false, w5: false } }
      ],
      monthlyGoals: [
        { id: uid(), month: mk, title: 'Finish current book', done: false },
        { id: uid(), month: mk, title: 'Maintain 80%+ habit consistency', done: false },
        { id: uid(), month: mk, title: 'Declutter digital workspace', done: true }
      ],
      settings: {
        theme: 'light',
        notificationsEnabled: false,
        soundEnabled: true,
        printBlank: false
      },
      auth: {
        enabled: false,
        hash: null,
        salt: null
      }
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return buildSampleData();
      const parsed = JSON.parse(raw);
      return {
        dailyHabits: Array.isArray(parsed.dailyHabits) ? parsed.dailyHabits : [],
        dailyTasks: Array.isArray(parsed.dailyTasks) ? parsed.dailyTasks : [],
        weeklyGoals: Array.isArray(parsed.weeklyGoals) ? parsed.weeklyGoals : [],
        monthlyGoals: Array.isArray(parsed.monthlyGoals) ? parsed.monthlyGoals : [],
        settings: {
          theme: 'light',
          notificationsEnabled: false,
          soundEnabled: true,
          printBlank: false,
          ...(parsed.settings || {})
        },
        auth: {
          enabled: false,
          hash: null,
          salt: null,
          ...(parsed.auth || {})
        }
      };
    } catch {
      return buildSampleData();
    }
  }

  let data = loadState();
  const nowInit = new Date();
  const ui = {
    view: 'sheet',
    habitView: window.innerWidth <= 640 ? 'list' : 'wheel',
    habitDate: toISODate(nowInit),
    wheelFit: false,
    clockMode: 'live',
    lastDialRenderKey: '',
    lastTickSecond: -1,
    year: nowInit.getFullYear(),
    month: nowInit.getMonth(),
    dailyDate: toISODate(nowInit),
    weekAnchor: toISODate(nowInit),
    notifiedKeys: new Set(),
    deferredPrompt: null
  };

  function kindBadgeHtml(kind, compact = false) {
    if (kind === 'habit') {
      return `<span class="badge badge-habit" title="Daily Habit">${compact ? 'H' : '↻ Habit'}</span>`;
    }
    return `<span class="badge badge-task" title="Scheduled Task">${compact ? 'T' : '✓ Task'}</span>`;
  }

  function saveState(skipSync = false) {
    const json = JSON.stringify(data);
    localStorage.setItem(STORAGE_KEY, json);
    updateStorageStats(json.length);
    if (!skipSync) scheduleGistSync();
  }

  function updateStorageStats(byteLen) {
    const el = document.getElementById('storage-size-label');
    if (el) {
      const kb = (byteLen / 1024).toFixed(2);
      el.textContent = `${kb} KB (JSON)`;
    }
  }

  function showToast(message) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 4200);
  }

  function playChime() {
    if (!data.settings.soundEnabled) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.46);
    } catch { /* ignore audio context restrictions */ }
  }

  // Theme
  function applyTheme() {
    const isDark = data.settings.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
    document.getElementById('theme-icon-sun').classList.toggle('hidden', isDark);
    document.getElementById('theme-icon-moon').classList.toggle('hidden', !isDark);
  }

  // Circular Habit Tracker SVG (matches Image 1 geometry)
  function renderCircularSVG(svgEl, { year, month, habits, blankMode = false, interactive = true }) {
    svgEl.innerHTML = '';
    const totalDays = daysInMonth(year, month);
    const ringCount = Math.max(8, habits.length);
    const cx = 420;
    const cy = 370;
    const innerR = 118;
    const outerR = 290;
    const ringStep = (outerR - innerR) / ringCount;

    // Sweep from -90 deg (12 o'clock) clockwise 295 deg so top-left stays open for horizontal lines
    const startDeg = -90;
    const totalSweep = 295;
    const dayStep = totalSweep / totalDays;

    const isDark = !blankMode && data.settings.theme === 'dark';
    const strokeColor = blankMode ? '#000000' : (isDark ? '#3f3f46' : '#52525b');
    const textColor = blankMode ? '#000000' : (isDark ? '#fafafa' : '#18181b');
    const mutedText = blankMode ? '#333333' : (isDark ? '#a1a1aa' : '#71717a');

    const todayObj = new Date();
    const isCurrentMonth = todayObj.getFullYear() === year && todayObj.getMonth() === month;
    const todayDay = todayObj.getDate();

    // Horizontal label lines extending left from Day 1 (top-left, like Image 1)
    const labelStartX = 24;
    for (let r = 0; r <= ringCount; r++) {
      const y = cy - (innerR + r * ringStep);
      svgEl.appendChild(createSvgEl('line', {
        x1: labelStartX, y1: y, x2: cx, y2: y,
        stroke: strokeColor, 'stroke-width': r === 0 || r === ringCount ? 1.2 : 0.8
      }));
    }

    // Numbered habit labels on horizontal lines (auto-scales if > 8 habits)
    const labelFontSize = Math.min(12, Math.max(8.5, ringStep * 0.56));
    for (let i = 0; i < ringCount; i++) {
      const habit = habits[i];
      const yCenter = cy - (innerR + (ringCount - 1 - i + 0.5) * ringStep);
      const labelStr = habit ? `${i + 1}. ${habit.title}` : `${i + 1}.`;
      const txt = createSvgEl('text', {
        x: labelStartX + 4,
        y: yCenter + labelFontSize * 0.34,
        fill: textColor,
        'font-size': labelFontSize.toFixed(1),
        'font-weight': habit ? '500' : '400'
      });
      txt.textContent = labelStr.length > 34 ? `${labelStr.slice(0, 32)}…` : labelStr;
      if (interactive && habit) {
        txt.style.cursor = 'pointer';
        txt.addEventListener('click', () => openHabitModal(habit.id));
      }
      svgEl.appendChild(txt);
    }

    // Radial sectors for each day 1..totalDays
    for (let d = 1; d <= totalDays; d++) {
      const a0 = (startDeg + (d - 1) * dayStep) * (Math.PI / 180);
      const a1 = (startDeg + d * dayStep) * (Math.PI / 180);
      const aMid = (a0 + a1) / 2;
      const dateStr = `${year}-${pad2(month + 1)}-${pad2(d)}`;
      const isToday = !blankMode && isCurrentMonth && d === todayDay;

      for (let i = 0; i < ringCount; i++) {
        const habit = habits[i];
        // Outer-to-inner ordering matches horizontal lines 1..N from top to bottom
        const rIn = innerR + (ringCount - 1 - i) * ringStep;
        const rOut = rIn + ringStep;

        const x1 = cx + rIn * Math.cos(a0);
        const y1 = cy + rIn * Math.sin(a0);
        const x2 = cx + rOut * Math.cos(a0);
        const y2 = cy + rOut * Math.sin(a0);
        const x3 = cx + rOut * Math.cos(a1);
        const y3 = cy + rOut * Math.sin(a1);
        const x4 = cx + rIn * Math.cos(a1);
        const y4 = cy + rIn * Math.sin(a1);

        const pathData = [
          `M ${x1.toFixed(2)} ${y1.toFixed(2)}`,
          `L ${x2.toFixed(2)} ${y2.toFixed(2)}`,
          `A ${rOut} ${rOut} 0 0 1 ${x3.toFixed(2)} ${y3.toFixed(2)}`,
          `L ${x4.toFixed(2)} ${y4.toFixed(2)}`,
          `A ${rIn} ${rIn} 0 0 0 ${x1.toFixed(2)} ${y1.toFixed(2)}`,
          'Z'
        ].join(' ');

        const checked = !blankMode && habit && habit.checks && habit.checks[dateStr];
        let fill = 'transparent';
        if (checked) {
          fill = habit.color || '#18181b';
        } else if (isToday) {
          fill = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)';
        }

        const cell = createSvgEl('path', {
          d: pathData,
          fill,
          stroke: strokeColor,
          'stroke-width': 0.85,
          class: interactive && habit ? 'habit-cell' : ''
        });

        if (interactive && habit) {
          const titleEl = createSvgEl('title');
          titleEl.textContent = `${habit.title} — ${MONTH_NAMES[month]} ${d}`;
          cell.appendChild(titleEl);
          cell.addEventListener('click', () => {
            if (!habit.checks) habit.checks = {};
            habit.checks[dateStr] = !habit.checks[dateStr];
            saveState();
            renderAll();
          });
        }
        svgEl.appendChild(cell);
      }

      // Day number outside outer ring
      const numR = outerR + 18;
      const nx = cx + numR * Math.cos(aMid);
      const ny = cy + numR * Math.sin(aMid);
      const dayLabel = createSvgEl('text', {
        x: nx.toFixed(1),
        y: ny.toFixed(1),
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        fill: isToday ? textColor : mutedText,
        'font-size': isToday ? 13 : 11.5,
        'font-weight': isToday ? '700' : '500'
      });
      dayLabel.textContent = String(d);
      svgEl.appendChild(dayLabel);
    }

    // Center "Month Of <Month>" label
    const centerTitle = createSvgEl('text', {
      x: cx,
      y: cy - 8,
      'text-anchor': 'middle',
      fill: mutedText,
      'font-size': 15,
      'font-style': 'italic'
    });
    centerTitle.textContent = 'Month Of';
    svgEl.appendChild(centerTitle);

    const centerMonth = createSvgEl('text', {
      x: cx,
      y: cy + 16,
      'text-anchor': 'middle',
      fill: textColor,
      'font-size': 20,
      'font-weight': '700'
    });
    centerMonth.textContent = `${MONTH_NAMES[month]} ${year}`;
    svgEl.appendChild(centerMonth);
  }

  // Schedule items for a given date (combines habits with time + daily tasks)
  function getScheduleForDate(dateStr) {
    const items = [];
    for (const h of data.dailyHabits) {
      const startMin = parseTimeToMinutes(h.time);
      if (startMin !== null) {
        items.push({
          kind: 'habit',
          id: h.id,
          title: h.title,
          time: h.time,
          startMin,
          durationMin: Number(h.durationMin) || 30,
          reminder: !!h.reminder,
          done: !!(h.checks && h.checks[dateStr]),
          color: h.color || '#18181b'
        });
      }
    }
    for (const t of data.dailyTasks) {
      if (t.date === dateStr) {
        const startMin = parseTimeToMinutes(t.time);
        items.push({
          kind: 'task',
          id: t.id,
          title: t.title,
          time: t.time,
          startMin: startMin !== null ? startMin : 0,
          durationMin: Number(t.durationMin) || 30,
          reminder: !!t.reminder,
          done: !!t.done,
          color: '#18181b'
        });
      }
    }
    items.sort((a, b) => a.startMin - b.startMin);
    annotateOverlaps(items);
    return items;
  }

  function annotateOverlaps(items) {
    items.forEach((item) => {
      item.hasOverlap = false;
      item.overlapsWith = [];
    });
    for (let i = 0; i < items.length; i++) {
      const a = items[i];
      const aEnd = a.startMin + a.durationMin;
      for (let j = i + 1; j < items.length; j++) {
        const b = items[j];
        const bEnd = b.startMin + b.durationMin;
        if (a.startMin < bEnd && b.startMin < aEnd) {
          a.hasOverlap = true;
          b.hasOverlap = true;
          a.overlapsWith.push(b.title);
          b.overlapsWith.push(a.title);
        }
      }
    }
    return items;
  }

  function notifyIfOverlapping(title, time, durationMin, dateStr, excludeId = null) {
    const startMin = parseTimeToMinutes(time);
    if (startMin === null) return;
    const endMin = startMin + (Number(durationMin) || 30);
    const existing = getScheduleForDate(dateStr).filter((x) => x.id !== excludeId);
    const conflicts = existing.filter((x) => startMin < (x.startMin + x.durationMin) && x.startMin < endMin);
    if (conflicts.length > 0) {
      const names = conflicts.map((c) => `"${c.title}" (${formatMinutes(c.startMin)})`).join(', ');
      triggerNotification('Time Overlap Detected', `"${title}" overlaps with ${names}`);
    }
  }

  function getCurrentAndNext(now = new Date()) {
    const today = toISODate(now);
    const items = getScheduleForDate(today);
    const nowMin = now.getHours() * 60 + now.getMinutes() + now.getSeconds() / 60;

    let current = null;
    let next = null;

    for (const item of items) {
      const endMin = item.startMin + item.durationMin;
      if (nowMin >= item.startMin && nowMin < endMin) {
        current = item;
      } else if (item.startMin > nowMin && !next) {
        next = item;
      }
    }
    return { current, next, items, nowMin };
  }

  // Live Analog Clock SVG + Now/Next updates
  function initAnalogClockFace() {
    const svg = document.getElementById('analog-clock-svg');
    if (!svg) return;
    svg.innerHTML = '';
    const cx = 220;
    const cy = 220;
    const r = 195;

    svg.appendChild(createSvgEl('circle', {
      cx, cy, r,
      fill: 'var(--card)',
      stroke: 'var(--border)',
      'stroke-width': 3
    }));

    // Schedule arc group (updated dynamically)
    svg.appendChild(createSvgEl('g', { id: 'clock-schedule-arcs' }));

    // 60 ticks + 12 numerals
    for (let i = 0; i < 60; i++) {
      const ang = (i * 6 - 90) * (Math.PI / 180);
      const isHour = i % 5 === 0;
      const r1 = isHour ? r - 18 : r - 10;
      const r2 = r - 4;
      svg.appendChild(createSvgEl('line', {
        x1: (cx + r1 * Math.cos(ang)).toFixed(2),
        y1: (cy + r1 * Math.sin(ang)).toFixed(2),
        x2: (cx + r2 * Math.cos(ang)).toFixed(2),
        y2: (cy + r2 * Math.sin(ang)).toFixed(2),
        stroke: isHour ? 'var(--foreground)' : 'var(--muted-foreground)',
        'stroke-width': isHour ? 2.5 : 1,
        'stroke-linecap': 'round'
      }));
    }

    for (let h = 1; h <= 12; h++) {
      const ang = (h * 30 - 90) * (Math.PI / 180);
      const nr = r - 34;
      const txt = createSvgEl('text', {
        x: (cx + nr * Math.cos(ang)).toFixed(2),
        y: (cy + nr * Math.sin(ang)).toFixed(2),
        'text-anchor': 'middle',
        'dominant-baseline': 'central',
        fill: 'var(--foreground)',
        'font-size': 16,
        'font-weight': '600'
      });
      txt.textContent = String(h);
      svg.appendChild(txt);
    }

    // Center badge text on dial for current task
    const dialLabel = createSvgEl('text', {
      id: 'clock-dial-task',
      x: cx,
      y: cy + 56,
      'text-anchor': 'middle',
      fill: 'var(--muted-foreground)',
      'font-size': 12,
      'font-weight': '600'
    });
    svg.appendChild(dialLabel);

    // Hands
    svg.appendChild(createSvgEl('line', {
      id: 'hand-hour', x1: cx, y1: cy, x2: cx, y2: cy - 105,
      stroke: 'var(--foreground)', 'stroke-width': 6, 'stroke-linecap': 'round'
    }));
    svg.appendChild(createSvgEl('line', {
      id: 'hand-minute', x1: cx, y1: cy, x2: cx, y2: cy - 150,
      stroke: 'var(--foreground)', 'stroke-width': 4, 'stroke-linecap': 'round'
    }));
    svg.appendChild(createSvgEl('line', {
      id: 'hand-second', x1: cx, y1: cy + 24, x2: cx, y2: cy - 165,
      stroke: 'var(--destructive)', 'stroke-width': 1.8, 'stroke-linecap': 'round'
    }));
    svg.appendChild(createSvgEl('circle', {
      cx, cy, r: 7, fill: 'var(--foreground)'
    }));
  }

  function updateClockTick(force = false) {
    if (document.hidden && !force) return;
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const s = now.getSeconds();
    const ms = now.getMilliseconds();

    const clockVisible = ui.view === 'clock' || document.body.classList.contains('widget-mode');
    if (clockVisible || force) {
      const secDeg = (s + ms / 1000) * 6;
      const minDeg = (m + s / 60) * 6;
      const hourDeg = ((h % 12) + m / 60) * 30;

      const hHand = document.getElementById('hand-hour');
      const mHand = document.getElementById('hand-minute');
      const sHand = document.getElementById('hand-second');
      if (hHand) hHand.setAttribute('transform', `rotate(${hourDeg.toFixed(2)} 220 220)`);
      if (mHand) mHand.setAttribute('transform', `rotate(${minDeg.toFixed(2)} 220 220)`);
      if (sHand) sHand.setAttribute('transform', `rotate(${secDeg.toFixed(2)} 220 220)`);
    }

    if (!force && s === ui.lastTickSecond) return;
    ui.lastTickSecond = s;

    const digitalStr = `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
    const stripTime = document.getElementById('strip-time');
    const clockDigital = document.getElementById('clock-digital-time');
    const clockDate = document.getElementById('clock-digital-date');
    if (stripTime) stripTime.textContent = digitalStr;
    if (clockDigital) clockDigital.textContent = digitalStr;
    if (clockDate) {
      clockDate.textContent = now.toLocaleDateString(undefined, {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
      });
    }

    const { current, next, items, nowMin } = getCurrentAndNext(now);

    const nextDocTitle = current ? `Orbit — ${current.title}` : 'Orbit — Habit & Task Tracker';
    if (document.title !== nextDocTitle) document.title = nextDocTitle;

    // Update top strip
    const stripCur = document.getElementById('strip-current-task');
    const stripNext = document.getElementById('strip-next-task');
    if (stripCur) {
      stripCur.textContent = current ? `${current.title} (${formatMinutes(current.startMin)})` : 'Free Time';
    }
    if (stripNext) {
      stripNext.textContent = next ? `${next.title} at ${formatMinutes(next.startMin)}` : 'None';
    }

    if (!clockVisible && !force) return;

    // Update Clock View cards
    const nowTitle = document.getElementById('clock-now-title');
    const nowTime = document.getElementById('clock-now-time');
    const nowRem = document.getElementById('clock-now-remaining');
    const nowProg = document.getElementById('clock-now-progress');
    const nowBtn = document.getElementById('clock-now-complete-btn');
    const nowKind = document.getElementById('clock-now-kind');
    const dialTask = document.getElementById('clock-dial-task');

    if (current) {
      const endMin = current.startMin + current.durationMin;
      const elapsed = Math.max(0, nowMin - current.startMin);
      const pct = Math.min(100, Math.round((elapsed / current.durationMin) * 100));
      const rem = Math.max(1, Math.ceil(endMin - nowMin));
      if (nowTitle) nowTitle.textContent = current.title;
      if (nowTime) nowTime.textContent = `${formatMinutes(current.startMin)} – ${formatMinutes(endMin)}`;
      if (nowKind) {
        nowKind.className = `badge ${current.kind === 'habit' ? 'badge-habit' : 'badge-task'}`;
        nowKind.textContent = current.kind === 'habit' ? '↻ Habit' : '✓ Task';
      }
      if (nowRem) nowRem.textContent = `${rem} min left`;
      if (nowProg) nowProg.style.width = `${pct}%`;
      if (dialTask) dialTask.textContent = current.title.slice(0, 26);
      if (nowBtn) {
        nowBtn.classList.toggle('hidden', current.done);
        nowBtn.onclick = () => toggleScheduleItem(current, toISODate(now));
      }
    } else {
      if (nowTitle) nowTitle.textContent = 'Free Time';
      if (nowTime) nowTime.textContent = 'No active scheduled task or habit right now';
      if (nowKind) nowKind.classList.add('hidden');
      if (nowRem) nowRem.textContent = '';
      if (nowProg) nowProg.style.width = '0%';
      if (dialTask) dialTask.textContent = next ? `Next: ${next.title.slice(0, 20)}` : 'Free Time';
      if (nowBtn) nowBtn.classList.add('hidden');
    }

    const nextTitle = document.getElementById('clock-next-title');
    const nextTime = document.getElementById('clock-next-time');
    const nextCd = document.getElementById('clock-next-countdown');
    const nextKind = document.getElementById('clock-next-kind');
    if (next) {
      const diff = Math.max(1, Math.ceil(next.startMin - nowMin));
      const hrs = Math.floor(diff / 60);
      const mins = diff % 60;
      const cdStr = hrs > 0 ? `in ${hrs}h ${mins}m` : `in ${mins}m`;
      if (nextTitle) nextTitle.textContent = next.title;
      if (nextTime) nextTime.textContent = `Starts at ${formatMinutes(next.startMin)} · ${next.durationMin}m`;
      if (nextKind) {
        nextKind.className = `badge ${next.kind === 'habit' ? 'badge-habit' : 'badge-task'}`;
        nextKind.textContent = next.kind === 'habit' ? '↻ Habit' : '✓ Task';
      }
      if (nextCd) nextCd.textContent = cdStr;
    } else {
      if (nextTitle) nextTitle.textContent = 'Nothing scheduled';
      if (nextTime) nextTime.textContent = 'Add a task or habit time to see it here';
      if (nextKind) nextKind.classList.add('hidden');
      if (nextCd) nextCd.textContent = '';
    }

    // Re-render dial arcs & timeline only when minute/mode/items change
    const dialKey = `${toISODate(now)}_${h}:${m}_${ui.clockMode}_${items.length}_${current?.id || ''}_${next?.id || ''}_${items.map((x) => x.done ? '1' : '0').join('')}`;
    if (dialKey !== ui.lastDialRenderKey) {
      ui.lastDialRenderKey = dialKey;
      renderClockDialArcs(items, current, next);
      renderClockTimeline(items, current);
    }
  }

  function renderClockDialArcs(items, current, next) {
    const arcGroup = document.getElementById('clock-schedule-arcs');
    const inspector = document.getElementById('clock-dial-inspector');
    if (!arcGroup) return;
    arcGroup.innerHTML = '';

    const drawArc = (item, arcR, strokeW, color, opacity, isNow = false) => {
      const dur = Math.max(10, Math.min(item.durationMin, 360));
      const sDeg = ((item.startMin % 720) / 720) * 360 - 90;
      const eDeg = (((item.startMin + dur) % 720) / 720) * 360 - 90;
      const a0 = sDeg * (Math.PI / 180);
      const a1 = eDeg * (Math.PI / 180);
      const x1 = 220 + arcR * Math.cos(a0);
      const y1 = 220 + arcR * Math.sin(a0);
      const x2 = 220 + arcR * Math.cos(a1);
      const y2 = 220 + arcR * Math.sin(a1);
      const sweep = ((eDeg - sDeg + 360) % 360) > 180 ? 1 : 0;

      const path = createSvgEl('path', {
        d: `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${arcR} ${arcR} 0 ${sweep} 1 ${x2.toFixed(1)} ${y2.toFixed(1)}`,
        fill: 'none',
        stroke: item.hasOverlap && !isNow ? '#d97706' : color,
        'stroke-width': strokeW,
        'stroke-linecap': 'round',
        ...(item.hasOverlap ? { 'stroke-dasharray': '6 4' } : {}),
        opacity,
        class: 'dial-arc'
      });
      const kindStr = item.kind === 'habit' ? 'Habit' : 'Task';
      const timeRange = `${formatMinutes(item.startMin)} – ${formatMinutes(item.startMin + item.durationMin)}`;
      const overlapNote = item.hasOverlap ? ` · ⚠ Overlaps with ${item.overlapsWith.join(', ')}` : '';
      const tip = createSvgEl('title');
      tip.textContent = `${kindStr}: ${item.title} (${timeRange})${overlapNote}`;
      path.appendChild(tip);

      const inspect = () => {
        if (inspector) {
          inspector.textContent = `${kindStr.toUpperCase()} · ${item.title} (${timeRange})${item.done ? ' · Done' : ''}${overlapNote}`;
        }
      };
      path.addEventListener('mouseenter', inspect);
      path.addEventListener('click', inspect);
      arcGroup.appendChild(path);
    };

    if (ui.clockMode === 'live') {
      if (current) drawArc(current, 183, 8, '#16a34a', 0.9);
      if (next) drawArc(next, 183, 8, next.kind === 'habit' ? '#7c3aed' : '#2563eb', 0.6);
      if (inspector) {
        inspector.textContent = 'Live Mode: showing Current & Next · Switch to AM / PM / All Day to view full schedule';
      }
      return;
    }

    const filtered = items.filter((item) => {
      if (ui.clockMode === 'am') return item.startMin < 720;
      if (ui.clockMode === 'pm') return item.startMin >= 720;
      return true;
    });

    filtered.forEach((item) => {
      const isNow = current && current.id === item.id;
      const color = isNow ? '#16a34a' : (item.kind === 'habit' ? '#7c3aed' : '#2563eb');
      const arcR = ui.clockMode === 'all' ? (item.startMin < 720 ? 185 : 171) : 183;
      const opacity = item.done ? 0.3 : (isNow ? 0.95 : 0.72);
      drawArc(item, arcR, ui.clockMode === 'all' ? 6 : 8, color, opacity, isNow);
    });

    if (inspector) {
      const label = ui.clockMode === 'am' ? 'AM (12a–12p)' : (ui.clockMode === 'pm' ? 'PM (12p–12a)' : 'All Day (Outer: AM · Inner: PM)');
      inspector.textContent = `${label}: ${filtered.length} scheduled item${filtered.length === 1 ? '' : 's'} — tap any arc to inspect`;
    }
  }

  function renderClockTimeline(items, current) {
    const timelineEl = document.getElementById('clock-timeline-list');
    if (!timelineEl) return;
    timelineEl.innerHTML = '';
    if (items.length === 0) {
      timelineEl.innerHTML = '<p class="muted-text text-xs">No timed items for today.</p>';
      return;
    }
    for (const item of items) {
      const div = document.createElement('div');
      const isNow = current && current.id === item.id;
      div.className = `mini-timeline-item ${item.done ? 'is-done' : ''} ${isNow ? 'is-now' : ''} ${item.hasOverlap ? 'has-overlap' : ''}`;
      const overlapBadge = item.hasOverlap ? '<span class="badge badge-warning" title="Time overlap">⚠</span>' : '';
      div.innerHTML = `<span class="badge-group">${kindBadgeHtml(item.kind, true)}${overlapBadge}<span>${escapeHtml(item.title)}</span></span><span class="muted-text">${formatMinutes(item.startMin)}</span>`;
      timelineEl.appendChild(div);
    }
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function toggleScheduleItem(item, dateStr) {
    if (item.kind === 'habit') {
      const h = data.dailyHabits.find((x) => x.id === item.id);
      if (h) {
        if (!h.checks) h.checks = {};
        h.checks[dateStr] = !h.checks[dateStr];
      }
    } else {
      const t = data.dailyTasks.find((x) => x.id === item.id);
      if (t) t.done = !t.done;
    }
    saveState();
    renderAll();
  }

  // Renderers
  function renderHeader() {
    const now = new Date();
    document.getElementById('header-date-badge').textContent = now.toLocaleDateString(undefined, {
      month: 'short', day: 'numeric', year: 'numeric'
    });
    document.getElementById('current-month-label').textContent = `${MONTH_NAMES[ui.month]} ${ui.year}`;
    const mNameEl = document.getElementById('monthly-goals-month-name');
    if (mNameEl) mNameEl.textContent = `${MONTH_NAMES[ui.month]} ${ui.year}`;
  }

  function renderMobileHabitList() {
    const listEl = document.getElementById('habit-mobile-list');
    const labelEl = document.getElementById('habit-date-label');
    const todayBtn = document.getElementById('habit-date-today');
    if (!listEl || !labelEl) return;

    const todayStr = toISODate(new Date());
    const selDate = new Date(ui.habitDate + 'T00:00:00');
    const isToday = ui.habitDate === todayStr;

    labelEl.textContent = isToday
      ? `Today · ${selDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
      : selDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    if (todayBtn) todayBtn.classList.toggle('hidden', isToday);

    listEl.innerHTML = '';
    if (data.dailyHabits.length === 0) {
      listEl.innerHTML = '<p class="muted-text text-xs">No habits yet. Tap "+ Add Habit" to create one.</p>';
      return;
    }

    // Last 7 days ending on ui.habitDate
    const recentDays = [];
    for (let offset = 6; offset >= 0; offset--) {
      const d = new Date(selDate);
      d.setDate(selDate.getDate() - offset);
      recentDays.push({
        iso: toISODate(d),
        short: DAY_NAMES[d.getDay()].slice(0, 1),
        num: d.getDate()
      });
    }

    const monthPrefix = toMonthKey(ui.year, ui.month);
    const totalDaysInMonth = daysInMonth(ui.year, ui.month);

    data.dailyHabits.forEach((h, idx) => {
      const checks = h.checks || {};
      const isDone = !!checks[ui.habitDate];
      const monthDoneCount = Object.keys(checks).filter((k) => k.startsWith(monthPrefix) && checks[k]).length;

      const card = document.createElement('div');
      card.className = `habit-mobile-card ${isDone ? 'is-done' : ''}`;

      const topRow = document.createElement('div');
      topRow.className = 'habit-mobile-top';

      const checkBtn = document.createElement('button');
      checkBtn.type = 'button';
      checkBtn.className = `habit-check-btn ${isDone ? 'checked' : ''}`;
      checkBtn.style.setProperty('--habit-color', h.color || '#18181b');
      checkBtn.setAttribute('aria-label', `Mark ${h.title} ${isDone ? 'incomplete' : 'complete'}`);
      checkBtn.innerHTML = isDone
        ? '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>'
        : '';
      checkBtn.addEventListener('click', () => {
        if (!h.checks) h.checks = {};
        h.checks[ui.habitDate] = !h.checks[ui.habitDate];
        saveState();
        renderAll();
      });

      const info = document.createElement('div');
      info.className = 'habit-mobile-info';
      info.innerHTML = `
        <div class="habit-mobile-title">${idx + 1}. ${escapeHtml(h.title)}</div>
        <div class="habit-mobile-meta">
          ${h.time ? `<span>${escapeHtml(h.time)}</span><span>·</span>` : ''}
          <span>${monthDoneCount}/${totalDaysInMonth} this month</span>
        </div>
      `;
      info.addEventListener('click', () => openHabitModal(h.id));

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'btn btn-ghost btn-icon habit-edit-btn';
      editBtn.title = 'Edit Habit';
      editBtn.setAttribute('aria-label', `Edit ${h.title}`);
      editBtn.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
      editBtn.addEventListener('click', () => openHabitModal(h.id));

      topRow.append(checkBtn, info, editBtn);

      const strip = document.createElement('div');
      strip.className = 'habit-7day-strip';
      recentDays.forEach((day) => {
        const dotBtn = document.createElement('button');
        dotBtn.type = 'button';
        const dayChecked = !!checks[day.iso];
        dotBtn.className = `habit-day-dot ${dayChecked ? 'checked' : ''} ${day.iso === ui.habitDate ? 'is-selected' : ''}`;
        dotBtn.style.setProperty('--habit-color', h.color || '#18181b');
        dotBtn.title = `${h.title} — ${day.iso}`;
        dotBtn.innerHTML = `<span class="dot-letter">${day.short}</span><span class="dot-num">${day.num}</span>`;
        dotBtn.addEventListener('click', () => {
          if (!h.checks) h.checks = {};
          h.checks[day.iso] = !h.checks[day.iso];
          saveState();
          renderAll();
        });
        strip.appendChild(dotBtn);
      });

      card.append(topRow, strip);
      listEl.appendChild(card);
    });
  }

  function renderSheetView() {
    const isList = ui.habitView === 'list';
    const listWrap = document.getElementById('habit-mobile-list-wrap');
    const wheelWrap = document.getElementById('habit-wheel-wrap');
    const descEl = document.getElementById('habit-tracker-desc');
    document.querySelectorAll('.habit-view-tabs [data-habit-view]').forEach((b) => {
      b.classList.toggle('active', b.dataset.habitView === ui.habitView);
    });
    if (listWrap && wheelWrap) {
      listWrap.classList.toggle('hidden', !isList);
      wheelWrap.classList.toggle('hidden', isList);
    }
    if (descEl) {
      descEl.textContent = isList
        ? 'Tap to check off today or any of the last 7 days.'
        : 'Tap any cell to mark a habit complete for that day.';
    }

    const circularWrapper = document.getElementById('circular-wrapper');
    const zoomBtn = document.getElementById('wheel-zoom-toggle');
    if (circularWrapper) {
      circularWrapper.classList.toggle('fit-screen', ui.wheelFit);
    }
    if (zoomBtn) {
      zoomBtn.textContent = ui.wheelFit ? 'Zoom In' : 'Fit Screen';
    }

    renderMobileHabitList();

    const svg = document.getElementById('circular-tracker-svg');
    renderCircularSVG(svg, { year: ui.year, month: ui.month, habits: data.dailyHabits });

    const legend = document.getElementById('habit-legend-list');
    legend.innerHTML = '';
    data.dailyHabits.forEach((h, idx) => {
      const pill = document.createElement('button');
      pill.className = 'habit-pill';
      pill.type = 'button';
      pill.innerHTML = `<span class="habit-dot" style="background:${h.color || '#18181b'}"></span><span>${idx + 1}. ${escapeHtml(h.title)}</span><span class="muted-text">${h.time || ''}</span>`;
      pill.addEventListener('click', () => openHabitModal(h.id));
      legend.appendChild(pill);
    });

    // Weekly Goals
    const mk = toMonthKey(ui.year, ui.month);
    const wBody = document.getElementById('weekly-goals-body');
    wBody.innerHTML = '';
    const wGoals = data.weeklyGoals.filter((g) => g.month === mk);
    if (wGoals.length === 0) {
      wBody.innerHTML = '<tr><td colspan="7" class="muted-text">No weekly goals for this month yet.</td></tr>';
    } else {
      wGoals.forEach((g) => {
        const tr = document.createElement('tr');
        const tdTitle = document.createElement('td');
        tdTitle.textContent = g.title;
        tr.appendChild(tdTitle);
        ['w1', 'w2', 'w3', 'w4', 'w5'].forEach((wk) => {
          const td = document.createElement('td');
          const cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = !!(g.weeks && g.weeks[wk]);
          cb.addEventListener('change', () => {
            if (!g.weeks) g.weeks = {};
            g.weeks[wk] = cb.checked;
            saveState();
          });
          td.appendChild(cb);
          tr.appendChild(td);
        });
        const tdDel = document.createElement('td');
        const delBtn = document.createElement('button');
        delBtn.className = 'btn btn-ghost btn-icon';
        delBtn.textContent = '×';
        delBtn.title = 'Delete goal';
        delBtn.addEventListener('click', () => {
          if (!confirm(`Delete weekly goal "${g.title}"?`)) return;
          data.weeklyGoals = data.weeklyGoals.filter((x) => x.id !== g.id);
          saveState();
          renderSheetView();
        });
        tdDel.appendChild(delBtn);
        tr.appendChild(tdDel);
        wBody.appendChild(tr);
      });
    }

    // Monthly Goals
    const mList = document.getElementById('monthly-goals-list');
    mList.innerHTML = '';
    const mGoals = data.monthlyGoals.filter((g) => g.month === mk);
    if (mGoals.length === 0) {
      mList.innerHTML = '<p class="muted-text text-xs">No monthly goals yet. Add one above.</p>';
    } else {
      mGoals.forEach((g) => {
        const row = document.createElement('div');
        row.className = `goal-row ${g.done ? 'done' : ''}`;
        const label = document.createElement('label');
        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = !!g.done;
        cb.addEventListener('change', () => {
          g.done = cb.checked;
          saveState();
          renderSheetView();
        });
        const span = document.createElement('span');
        span.textContent = g.title;
        label.append(cb, span);

        const delBtn = document.createElement('button');
        delBtn.className = 'btn btn-ghost btn-icon';
        delBtn.textContent = '×';
        delBtn.addEventListener('click', () => {
          if (!confirm(`Delete monthly goal "${g.title}"?`)) return;
          data.monthlyGoals = data.monthlyGoals.filter((x) => x.id !== g.id);
          saveState();
          renderSheetView();
        });

        row.append(label, delBtn);
        mList.appendChild(row);
      });
    }
  }

  function renderDailyView() {
    const dObj = new Date(ui.dailyDate + 'T00:00:00');
    document.getElementById('daily-date-label').textContent = dObj.toLocaleDateString(undefined, {
      weekday: 'long', month: 'short', day: 'numeric', year: 'numeric'
    });
    const list = document.getElementById('daily-schedule-list');
    list.innerHTML = '';
    const items = getScheduleForDate(ui.dailyDate);
    if (items.length === 0) {
      list.innerHTML = '<p class="muted-text">No tasks or scheduled habits for this day.</p>';
      return;
    }
    const overlapping = items.filter((x) => x.hasOverlap);
    if (overlapping.length > 0) {
      const banner = document.createElement('div');
      banner.className = 'overlap-banner';
      banner.innerHTML = `<strong>⚠ Time Overlap Detected:</strong> ${overlapping.map((x) => escapeHtml(x.title)).join(', ')} share overlapping time slots.`;
      list.appendChild(banner);
    }
    items.forEach((item) => {
      const row = document.createElement('div');
      row.className = `schedule-item ${item.done ? 'done' : ''} ${item.hasOverlap ? 'has-overlap' : ''}`;

      const left = document.createElement('div');
      left.className = 'schedule-item-left';
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = item.done;
      cb.addEventListener('change', () => toggleScheduleItem(item, ui.dailyDate));

      const overlapTag = item.hasOverlap
        ? ` <span class="badge badge-warning" title="Overlaps with ${escapeHtml(item.overlapsWith.join(', '))}">⚠ Overlap</span>`
        : '';
      const info = document.createElement('div');
      info.innerHTML = `<div class="schedule-title">${escapeHtml(item.title)}</div>
        <div class="schedule-time">${formatMinutes(item.startMin)} – ${formatMinutes(item.startMin + item.durationMin)} · ${kindBadgeHtml(item.kind)}${overlapTag}</div>`;

      left.append(cb, info);
      row.appendChild(left);

      if (item.kind === 'task') {
        const del = document.createElement('button');
        del.className = 'btn btn-ghost btn-icon';
        del.textContent = '×';
        del.title = 'Delete task';
        del.addEventListener('click', () => {
          if (!confirm(`Delete task "${item.title}"?`)) return;
          data.dailyTasks = data.dailyTasks.filter((t) => t.id !== item.id);
          saveState();
          renderAll();
        });
        row.appendChild(del);
      }
      list.appendChild(row);
    });
  }

  function renderWeeklyView() {
    const anchor = new Date(ui.weekAnchor + 'T00:00:00');
    const dayOfWeek = anchor.getDay();
    const start = new Date(anchor);
    start.setDate(anchor.getDate() - dayOfWeek);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    document.getElementById('weekly-range-label').textContent =
      `${start.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;

    const grid = document.getElementById('weekly-days-grid');
    grid.innerHTML = '';
    const todayStr = toISODate(new Date());

    for (let i = 0; i < 7; i++) {
      const d = new Date(start);
      d.setDate(start.getDate() + i);
      const dStr = toISODate(d);
      const col = document.createElement('div');
      col.className = `week-day-col ${dStr === todayStr ? 'is-today' : ''}`;

      const items = getScheduleForDate(dStr);
      const doneCount = items.filter((x) => x.done).length;
      col.innerHTML = `<div class="week-day-head"><span>${DAY_NAMES[d.getDay()]} ${d.getDate()}</span><span class="muted-text">${doneCount}/${items.length}</span></div>`;

      items.forEach((item) => {
        const chip = document.createElement('div');
        chip.className = `week-task-chip ${item.kind === 'habit' ? 'is-habit' : 'is-task'} ${item.done ? 'done' : ''} ${item.hasOverlap ? 'has-overlap' : ''}`;
        const warn = item.hasOverlap ? '<span title="Time overlap">⚠</span>' : '';
        chip.innerHTML = `<span>${warn} ${item.time} · ${escapeHtml(item.title)}</span>${kindBadgeHtml(item.kind, true)}`;
        chip.style.cursor = 'pointer';
        chip.addEventListener('click', () => toggleScheduleItem(item, dStr));
        col.appendChild(chip);
      });

      grid.appendChild(col);
    }
  }

  function renderDataSettings() {
    document.getElementById('setting-notifications').checked = !!data.settings.notificationsEnabled;
    document.getElementById('setting-sound').checked = !!data.settings.soundEnabled;
    document.getElementById('setting-print-blank').checked = !!data.settings.printBlank;
    const notifyLabel = document.getElementById('notify-btn-label');
    if (notifyLabel) {
      notifyLabel.textContent = data.settings.notificationsEnabled ? 'Alerts On' : 'Alerts';
    }
    updateStorageStats(JSON.stringify(data).length);
  }

  // Printable Paper Sheet (Image 1 layout)
  function buildPrintSheet() {
    const container = document.getElementById('print-sheet');
    const blank = !!data.settings.printBlank;
    const mk = toMonthKey(ui.year, ui.month);
    const wGoals = data.weeklyGoals.filter((g) => g.month === mk);
    const mGoals = data.monthlyGoals.filter((g) => g.month === mk);

    container.innerHTML = `
      <div class="print-header">
        <h1>Habit Tracker — ${MONTH_NAMES[ui.month]} ${ui.year}</h1>
      </div>
      <div class="print-layout">
        <div>
          <svg id="print-circular-svg" viewBox="0 0 760 700" style="width:100%;height:auto;"></svg>
        </div>
        <div>
          <div class="print-box">
            <div class="print-box-title">Weekly Goals</div>
            <table class="print-table">
              <thead><tr><th>Goal</th><th>W1</th><th>W2</th><th>W3</th><th>W4</th><th>W5</th></tr></thead>
              <tbody id="print-weekly-body"></tbody>
            </table>
          </div>
          <div class="print-box">
            <div class="print-box-title">Monthly Goals</div>
            <table class="print-table">
              <tbody id="print-monthly-body"></tbody>
            </table>
          </div>
        </div>
      </div>
    `;

    const printSvg = document.getElementById('print-circular-svg');
    renderCircularSVG(printSvg, {
      year: ui.year,
      month: ui.month,
      habits: blank ? [] : data.dailyHabits,
      blankMode: true,
      interactive: false
    });

    const pwBody = document.getElementById('print-weekly-body');
    const wRows = Math.max(7, wGoals.length);
    for (let i = 0; i < wRows; i++) {
      const g = !blank ? wGoals[i] : null;
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${g ? escapeHtml(g.title) : ''}</td>
        <td>${g && g.weeks?.w1 ? '✓' : ''}</td>
        <td>${g && g.weeks?.w2 ? '✓' : ''}</td>
        <td>${g && g.weeks?.w3 ? '✓' : ''}</td>
        <td>${g && g.weeks?.w4 ? '✓' : ''}</td>
        <td>${g && g.weeks?.w5 ? '✓' : ''}</td>`;
      pwBody.appendChild(tr);
    }

    const pmBody = document.getElementById('print-monthly-body');
    const mRows = Math.max(8, mGoals.length);
    for (let i = 0; i < mRows; i++) {
      const g = !blank ? mGoals[i] : null;
      const tr = document.createElement('tr');
      tr.innerHTML = `<td>${g ? escapeHtml(g.title) : ''}</td><td>${g && g.done ? '✓' : ''}</td>`;
      pmBody.appendChild(tr);
    }
  }

  // Modals
  const modalBackdrop = document.getElementById('modal-backdrop');
  const modalTitle = document.getElementById('modal-title');
  const modalFields = document.getElementById('modal-fields');
  const modalForm = document.getElementById('modal-form');
  const modalDeleteBtn = document.getElementById('modal-delete-btn');
  let modalSubmitHandler = null;

  function closeModal() {
    modalBackdrop.classList.add('hidden');
    modalSubmitHandler = null;
  }

  function openHabitModal(habitId = null) {
    const existing = habitId ? data.dailyHabits.find((h) => h.id === habitId) : null;
    modalTitle.textContent = existing ? 'Edit Daily Habit' : 'Add Daily Habit';
    modalFields.innerHTML = `
      <div class="field-group">
        <label class="field-label">Habit Name</label>
        <input name="title" class="input" required value="${existing ? escapeHtml(existing.title) : ''}" placeholder="e.g., Morning Run" />
      </div>
      <div class="field-group">
        <label class="field-label">Scheduled Time (for Analog Clock & Reminders)</label>
        <input name="time" type="time" class="input" value="${existing ? (existing.time || '08:00') : '08:00'}" />
      </div>
      <div class="field-group">
        <label class="field-label">Duration (minutes)</label>
        <input name="durationMin" type="number" min="5" max="480" step="5" class="input" value="${existing ? (existing.durationMin || 30) : 30}" />
      </div>
      <div class="field-group">
        <label class="field-label">Ring Color</label>
        <input name="color" type="color" class="input" style="height:36px;padding:2px;" value="${existing ? (existing.color || '#18181b') : HABIT_COLORS[data.dailyHabits.length % HABIT_COLORS.length]}" />
      </div>
      <label class="checkbox-inline">
        <input name="reminder" type="checkbox" ${!existing || existing.reminder ? 'checked' : ''} />
        <span>Enable Reminder Alert</span>
      </label>
    `;

    modalDeleteBtn.classList.toggle('hidden', !existing);
    modalDeleteBtn.onclick = () => {
      if (!confirm(`Delete habit "${existing.title}" and its tracking history?`)) return;
      data.dailyHabits = data.dailyHabits.filter((h) => h.id !== habitId);
      saveState();
      closeModal();
      renderAll();
    };

    modalSubmitHandler = (fd) => {
      const payload = {
        title: fd.get('title').trim(),
        time: fd.get('time'),
        durationMin: Number(fd.get('durationMin')) || 30,
        color: fd.get('color') || '#18181b',
        reminder: fd.get('reminder') === 'on'
      };
      if (!payload.title) return;
      let targetId = existing ? existing.id : uid();
      notifyIfOverlapping(payload.title, payload.time, payload.durationMin, toISODate(new Date()), existing ? existing.id : null);
      if (existing) {
        Object.assign(existing, payload);
      } else {
        data.dailyHabits.push({ id: targetId, ...payload, checks: {} });
      }
      saveState();
      closeModal();
      renderAll();
    };
    modalBackdrop.classList.remove('hidden');
  }

  function openSimpleGoalModal(type) {
    modalTitle.textContent = type === 'weekly' ? 'Add Weekly Goal' : 'Add Monthly Goal';
    modalFields.innerHTML = `
      <div class="field-group">
        <label class="field-label">Goal Description</label>
        <input name="title" class="input" required placeholder="e.g., Exercise 4x per week" />
      </div>
    `;
    modalDeleteBtn.classList.add('hidden');
    modalSubmitHandler = (fd) => {
      const title = fd.get('title').trim();
      if (!title) return;
      const mk = toMonthKey(ui.year, ui.month);
      if (type === 'weekly') {
        data.weeklyGoals.push({ id: uid(), month: mk, title, weeks: { w1: false, w2: false, w3: false, w4: false, w5: false } });
      } else {
        data.monthlyGoals.push({ id: uid(), month: mk, title, done: false });
      }
      saveState();
      closeModal();
      renderAll();
    };
    modalBackdrop.classList.remove('hidden');
  }

  // Notifications & Reminders
  async function requestNotificationPermission() {
    if (!('Notification' in window)) {
      showToast('Browser notifications are not supported here. In-app alerts will still work.');
      return false;
    }
    const perm = await Notification.requestPermission();
    const granted = perm === 'granted';
    data.settings.notificationsEnabled = granted;
    saveState();
    renderDataSettings();
    showToast(granted ? 'Reminders enabled!' : 'Notification permission denied.');
    return granted;
  }

  function triggerNotification(title, body) {
    showToast(`${title} — ${body}`);
    playChime();
    if (data.settings.notificationsEnabled && 'Notification' in window && Notification.permission === 'granted') {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.ready.then((reg) => {
          reg.showNotification(title, { body, icon: './icons/icon-192.png', badge: './icons/icon-192.png' });
        }).catch(() => new Notification(title, { body }));
      } else {
        new Notification(title, { body });
      }
    }
  }

  function checkReminders() {
    const now = new Date();
    const today = toISODate(now);
    const hhmm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    const items = getScheduleForDate(today);
    for (const item of items) {
      if (!item.reminder || item.done) continue;
      if (item.time === hhmm) {
        const key = `${today}_${hhmm}_${item.id}`;
        if (!ui.notifiedKeys.has(key)) {
          ui.notifiedKeys.add(key);
          triggerNotification('Orbit Reminder', `${item.title} (${formatMinutes(item.startMin)})`);
        }
      }
    }
  }

  function renderWidgetPanel() {
    const list = document.getElementById('widget-habits-list');
    const badge = document.getElementById('widget-progress-badge');
    const timeInput = document.getElementById('widget-task-time');
    if (!list) return;

    const now = new Date();
    const today = toISODate(now);
    if (timeInput && !timeInput.value) {
      timeInput.value = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    }

    list.innerHTML = '';
    let doneCount = 0;
    data.dailyHabits.forEach((h) => {
      const isDone = !!(h.checks && h.checks[today]);
      if (isDone) doneCount++;
      const row = document.createElement('div');
      row.className = `widget-habit-row ${isDone ? 'done' : ''}`;
      const label = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = isDone;
      cb.addEventListener('change', () => {
        if (!h.checks) h.checks = {};
        h.checks[today] = cb.checked;
        saveState();
        renderAll();
      });
      const span = document.createElement('span');
      span.textContent = h.title;
      label.append(cb, span);
      const tSpan = document.createElement('span');
      tSpan.className = 'muted-text text-xs';
      tSpan.textContent = h.time || '';
      row.append(label, tSpan);
      list.appendChild(row);
    });

    if (badge) {
      badge.textContent = `${doneCount}/${data.dailyHabits.length} done`;
    }
  }

  function renderAll() {
    renderHeader();
    renderSheetView();
    renderDailyView();
    renderWeeklyView();
    renderDataSettings();
    renderWidgetPanel();
    updateClockTick(true);
  }

  // Event Wiring
  function bindEvents() {
    document.querySelectorAll('nav.tabs-list .tab-trigger[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.view = btn.dataset.view;
        document.querySelectorAll('nav.tabs-list .tab-trigger[data-view]').forEach((b) => {
          b.classList.toggle('active', b === btn);
          b.setAttribute('aria-selected', String(b === btn));
        });
        document.querySelectorAll('.view').forEach((v) => {
          v.classList.toggle('active', v.id === `view-${ui.view}`);
        });
      });
    });

    document.getElementById('open-clock-btn').addEventListener('click', () => {
      document.querySelector('.tab-trigger[data-view="clock"]').click();
    });

    document.querySelectorAll('.clock-mode-tabs [data-clock-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.clockMode = btn.dataset.clockMode;
        ui.lastDialRenderKey = '';
        document.querySelectorAll('.clock-mode-tabs [data-clock-mode]').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        updateClockTick();
      });
    });

    document.getElementById('prev-month-btn').addEventListener('click', () => {
      ui.month -= 1;
      if (ui.month < 0) { ui.month = 11; ui.year -= 1; }
      renderAll();
    });
    document.getElementById('next-month-btn').addEventListener('click', () => {
      ui.month += 1;
      if (ui.month > 11) { ui.month = 0; ui.year += 1; }
      renderAll();
    });

    document.getElementById('theme-btn').addEventListener('click', () => {
      data.settings.theme = data.settings.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
      renderSheetView();
    });

    document.getElementById('notify-btn').addEventListener('click', requestNotificationPermission);
    document.getElementById('print-btn').addEventListener('click', () => {
      buildPrintSheet();
      window.print();
    });
    document.getElementById('print-now-btn').addEventListener('click', () => {
      buildPrintSheet();
      window.print();
    });

    document.getElementById('add-habit-btn').addEventListener('click', () => openHabitModal(null));
    document.querySelectorAll('.habit-view-tabs [data-habit-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.habitView = btn.dataset.habitView;
        renderSheetView();
      });
    });
    const shiftHabitDate = (delta) => {
      const d = new Date(ui.habitDate + 'T00:00:00');
      d.setDate(d.getDate() + delta);
      ui.habitDate = toISODate(d);
      renderMobileHabitList();
    };
    const hPrev = document.getElementById('habit-date-prev');
    const hNext = document.getElementById('habit-date-next');
    const hToday = document.getElementById('habit-date-today');
    const wheelZoomBtn = document.getElementById('wheel-zoom-toggle');
    if (hPrev) hPrev.addEventListener('click', () => shiftHabitDate(-1));
    if (hNext) hNext.addEventListener('click', () => shiftHabitDate(1));
    if (hToday) hToday.addEventListener('click', () => {
      ui.habitDate = toISODate(new Date());
      renderMobileHabitList();
    });
    if (wheelZoomBtn) wheelZoomBtn.addEventListener('click', () => {
      ui.wheelFit = !ui.wheelFit;
      renderSheetView();
    });
    document.getElementById('add-weekly-goal-btn').addEventListener('click', () => openSimpleGoalModal('weekly'));
    document.getElementById('add-monthly-goal-btn').addEventListener('click', () => openSimpleGoalModal('monthly'));

    document.getElementById('modal-close-btn').addEventListener('click', closeModal);
    document.getElementById('modal-cancel-btn').addEventListener('click', closeModal);
    modalBackdrop.addEventListener('click', (e) => { if (e.target === modalBackdrop) closeModal(); });
    modalForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (modalSubmitHandler) modalSubmitHandler(new FormData(modalForm));
    });

    document.getElementById('clock-fullscreen-btn').addEventListener('click', () => {
      const stage = document.getElementById('clock-stage');
      stage.classList.toggle('fullscreen-mode');
      const isFull = stage.classList.contains('fullscreen-mode');
      document.getElementById('clock-fullscreen-btn').textContent = isFull ? 'Exit Fullscreen' : 'Fullscreen';
    });

    // Daily form
    document.getElementById('add-task-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const title = document.getElementById('task-title-input').value.trim();
      const time = document.getElementById('task-time-input').value || '09:00';
      const durationMin = Number(document.getElementById('task-duration-input').value) || 30;
      const reminder = document.getElementById('task-reminder-input').checked;
      if (!title) return;
      const newId = uid();
      notifyIfOverlapping(title, time, durationMin, ui.dailyDate, null);
      data.dailyTasks.push({ id: newId, date: ui.dailyDate, title, time, durationMin, reminder, done: false });
      document.getElementById('task-title-input').value = '';
      saveState();
      renderAll();
    });

    const shiftDaily = (delta) => {
      const d = new Date(ui.dailyDate + 'T00:00:00');
      d.setDate(d.getDate() + delta);
      ui.dailyDate = toISODate(d);
      renderDailyView();
    };
    document.getElementById('daily-prev-btn').addEventListener('click', () => shiftDaily(-1));
    document.getElementById('daily-next-btn').addEventListener('click', () => shiftDaily(1));
    document.getElementById('daily-today-btn').addEventListener('click', () => {
      ui.dailyDate = toISODate(new Date());
      renderDailyView();
    });

    const shiftWeek = (delta) => {
      const d = new Date(ui.weekAnchor + 'T00:00:00');
      d.setDate(d.getDate() + delta * 7);
      ui.weekAnchor = toISODate(d);
      renderWeeklyView();
    };
    document.getElementById('week-prev-btn').addEventListener('click', () => shiftWeek(-1));
    document.getElementById('week-next-btn').addEventListener('click', () => shiftWeek(1));
    document.getElementById('week-this-btn').addEventListener('click', () => {
      ui.weekAnchor = toISODate(new Date());
      renderWeeklyView();
    });

    // Data & Settings
    document.getElementById('export-json-btn').addEventListener('click', () => {
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `orbit-backup-${toISODate(new Date())}.json`;
      a.click();
      URL.revokeObjectURL(url);
    });

    document.getElementById('import-json-input').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
          data = {
            dailyHabits: Array.isArray(parsed.dailyHabits) ? parsed.dailyHabits : [],
            dailyTasks: Array.isArray(parsed.dailyTasks) ? parsed.dailyTasks : [],
            weeklyGoals: Array.isArray(parsed.weeklyGoals) ? parsed.weeklyGoals : [],
            monthlyGoals: Array.isArray(parsed.monthlyGoals) ? parsed.monthlyGoals : [],
            settings: { ...data.settings, ...(parsed.settings || {}) },
            auth: data.auth
          };
          saveState();
          applyTheme();
          renderAll();
          showToast('JSON backup imported.');
        } catch {
          showToast('Invalid JSON file.');
        }
      };
      reader.readAsText(file);
      e.target.value = '';
    });

    document.getElementById('load-sample-btn').addEventListener('click', () => {
      const prevAuth = data.auth;
      data = buildSampleData();
      data.auth = prevAuth;
      saveState();
      applyTheme();
      renderAll();
      showToast('Sample data loaded.');
    });

    document.getElementById('clear-data-btn').addEventListener('click', () => {
      if (!confirm('Clear all habits, tasks, and goals?')) return;
      data = { dailyHabits: [], dailyTasks: [], weeklyGoals: [], monthlyGoals: [], settings: data.settings, auth: data.auth };
      saveState();
      renderAll();
      showToast('All data cleared.');
    });

    document.getElementById('setting-notifications').addEventListener('change', async (e) => {
      if (e.target.checked) {
        await requestNotificationPermission();
      } else {
        data.settings.notificationsEnabled = false;
        saveState();
        renderDataSettings();
      }
    });
    document.getElementById('setting-sound').addEventListener('change', (e) => {
      data.settings.soundEnabled = e.target.checked;
      saveState();
    });
    document.getElementById('setting-print-blank').addEventListener('change', (e) => {
      data.settings.printBlank = e.target.checked;
      saveState();
    });
    document.getElementById('test-notify-btn').addEventListener('click', () => {
      triggerNotification('Orbit Test Reminder', 'Your reminders and sound chime are working!');
    });

    // Security & App Lock
    document.getElementById('set-passcode-btn').addEventListener('click', openPasscodeModal);
    document.getElementById('lock-now-btn').addEventListener('click', lockApp);
    document.getElementById('lock-app-btn').addEventListener('click', lockApp);
    document.getElementById('disable-lock-btn').addEventListener('click', () => {
      if (!confirm('Remove passcode lock from this device?')) return;
      data.auth = { enabled: false, hash: null, salt: null };
      saveState();
      renderSecurityUI();
      showToast('App lock removed.');
    });
    document.getElementById('setting-lock-enabled').addEventListener('change', (e) => {
      if (e.target.checked && !data.auth.hash) {
        e.target.checked = false;
        openPasscodeModal();
        return;
      }
      data.auth.enabled = e.target.checked;
      saveState();
      renderSecurityUI();
    });

    document.getElementById('lock-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const input = document.getElementById('lock-passcode-input');
      const errEl = document.getElementById('lock-error-msg');
      const attempt = await sha256Hex(`${data.auth.salt}:${input.value}`);
      if (attempt === data.auth.hash) {
        input.value = '';
        errEl.classList.add('hidden');
        document.getElementById('lock-screen').classList.add('hidden');
      } else {
        errEl.textContent = 'Incorrect passcode. Please try again.';
        errEl.classList.remove('hidden');
        input.select();
      }
    });

    document.getElementById('lock-reset-btn').addEventListener('click', () => {
      if (!confirm('Resetting a forgotten passcode will wipe all local habits, tasks, and goals on this device. Continue?')) return;
      localStorage.removeItem(STORAGE_KEY);
      data = buildSampleData();
      saveState();
      document.getElementById('lock-screen').classList.add('hidden');
      renderAll();
      renderSecurityUI();
      showToast('Local data reset.');
    });

    // Cross-Platform Widget
    document.getElementById('open-widget-btn').addEventListener('click', launchWidgetPopup);
    document.getElementById('launch-widget-btn').addEventListener('click', launchWidgetPopup);
    document.getElementById('widget-theme-btn').addEventListener('click', () => {
      data.settings.theme = data.settings.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
      renderSheetView();
    });
    document.getElementById('widget-quick-add-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const titleEl = document.getElementById('widget-task-title');
      const timeEl = document.getElementById('widget-task-time');
      const title = titleEl.value.trim();
      const time = timeEl.value || '09:00';
      if (!title) return;
      const today = toISODate(new Date());
      notifyIfOverlapping(title, time, 30, today, null);
      data.dailyTasks.push({ id: uid(), date: today, title, time, durationMin: 30, reminder: true, done: false });
      titleEl.value = '';
      saveState();
      renderAll();
    });
    document.getElementById('copy-widget-url-btn').addEventListener('click', async () => {
      const widgetUrl = new URL('./?widget=1', location.href).href;
      try {
        await navigator.clipboard.writeText(widgetUrl);
        showToast('Widget URL copied to clipboard.');
      } catch {
        showToast(widgetUrl);
      }
    });

    // Escape key closes modals or exits fullscreen clock
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!modalBackdrop.classList.contains('hidden')) {
        closeModal();
      } else {
        const stage = document.getElementById('clock-stage');
        if (stage && stage.classList.contains('fullscreen-mode')) {
          stage.classList.remove('fullscreen-mode');
          document.getElementById('clock-fullscreen-btn').textContent = 'Fullscreen';
        }
      }
    });

    // PWA Install Prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      ui.deferredPrompt = e;
      document.getElementById('install-btn').classList.remove('hidden');
    });
    document.getElementById('install-btn').addEventListener('click', async () => {
      if (!ui.deferredPrompt) return;
      ui.deferredPrompt.prompt();
      await ui.deferredPrompt.userChoice;
      ui.deferredPrompt = null;
      document.getElementById('install-btn').classList.add('hidden');
    });
  }

  async function sha256Hex(text) {
    if (window.crypto && window.crypto.subtle) {
      const buf = new TextEncoder().encode(text);
      const digest = await window.crypto.subtle.digest('SHA-256', buf);
      return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) {
      h ^= text.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16);
  }

  function renderSecurityUI() {
    const hasPasscode = !!(data.auth && data.auth.hash);
    const isEnabled = !!(data.auth && data.auth.enabled && hasPasscode);
    const lockChk = document.getElementById('setting-lock-enabled');
    const badge = document.getElementById('lock-status-badge');
    const topLockBtn = document.getElementById('lock-app-btn');
    const lockNowBtn = document.getElementById('lock-now-btn');
    const disableBtn = document.getElementById('disable-lock-btn');

    if (lockChk) lockChk.checked = isEnabled;
    if (badge) {
      badge.textContent = isEnabled ? 'Protected' : (hasPasscode ? 'Passcode Set' : 'Unlocked');
      badge.className = `badge ${isEnabled ? 'badge-success' : 'badge-secondary'}`;
    }
    if (topLockBtn) topLockBtn.classList.toggle('hidden', !hasPasscode);
    if (lockNowBtn) lockNowBtn.classList.toggle('hidden', !hasPasscode);
    if (disableBtn) disableBtn.classList.toggle('hidden', !hasPasscode);
  }

  function lockApp() {
    if (!data.auth || !data.auth.hash) {
      openPasscodeModal();
      return;
    }
    document.getElementById('lock-error-msg').classList.add('hidden');
    document.getElementById('lock-passcode-input').value = '';
    document.getElementById('lock-screen').classList.remove('hidden');
    setTimeout(() => document.getElementById('lock-passcode-input').focus(), 50);
  }

  function openPasscodeModal() {
    modalTitle.textContent = data.auth?.hash ? 'Change Passcode' : 'Set Personal Passcode';
    modalFields.innerHTML = `
      <input type="text" name="username" value="MahajanTarun" autocomplete="username" class="sr-only" tabindex="-1" aria-hidden="true" readonly />
      <div class="field-group">
        <label class="field-label">New Passcode (min 4 characters)</label>
        <input name="passcode" type="password" minlength="4" autocomplete="new-password" class="input" required placeholder="Enter new passcode" />
      </div>
      <div class="field-group">
        <label class="field-label">Confirm Passcode</label>
        <input name="confirm" type="password" minlength="4" autocomplete="new-password" class="input" required placeholder="Re-enter passcode" />
      </div>
    `;
    modalDeleteBtn.classList.add('hidden');
    modalSubmitHandler = async (fd) => {
      const p1 = String(fd.get('passcode') || '');
      const p2 = String(fd.get('confirm') || '');
      if (p1.length < 4 || p1 !== p2) {
        showToast('Passcodes must match and be at least 4 characters.');
        return;
      }
      const salt = uid() + uid();
      const hash = await sha256Hex(`${salt}:${p1}`);
      data.auth = { enabled: true, salt, hash };
      saveState();
      closeModal();
      renderSecurityUI();
      showToast('Passcode lock enabled!');
    };
    modalBackdrop.classList.remove('hidden');
  }

  async function launchWidgetPopup() {
    const url = './?widget=1';
    if ('documentPictureInPicture' in window) {
      try {
        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: 410,
          height: 600
        });
        pipWin.document.body.style.margin = '0';
        pipWin.document.body.style.height = '100vh';
        const frame = pipWin.document.createElement('iframe');
        frame.src = url;
        frame.style.border = 'none';
        frame.style.width = '100%';
        frame.style.height = '100%';
        pipWin.document.body.appendChild(frame);
        return;
      } catch { /* fall back to window.open */ }
    }
    const popup = window.open(url, 'orbit_widget', 'width=410,height=600,menubar=no,toolbar=no,location=no,status=no');
    if (!popup) {
      location.href = url;
    }
  }

  function applyUrlParams() {
    const params = new URLSearchParams(location.search);
    if (params.get('widget') === '1') {
      document.body.classList.add('widget-mode');
      document.getElementById('widget-exit-bar').classList.remove('hidden');
      const clockTab = document.querySelector('nav.tabs-list .tab-trigger[data-view="clock"]');
      if (clockTab) clockTab.click();
      return;
    }
    const targetView = params.get('view');
    if (targetView) {
      const tab = document.querySelector(`nav.tabs-list .tab-trigger[data-view="${targetView}"]`);
      if (tab) tab.click();
    }
  }

  // GitHub Owner Auth & Private Gist Sync
  let ghSyncTimer = null;

  function loadGhAuth() {
    try {
      const raw = localStorage.getItem(GH_AUTH_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  function saveGhAuth(authObj) {
    if (!authObj) {
      localStorage.removeItem(GH_AUTH_KEY);
    } else {
      localStorage.setItem(GH_AUTH_KEY, JSON.stringify(authObj));
    }
    renderGhSyncUI();
  }

  function setSyncBadge(text, badgeClass = 'badge-secondary') {
    const el = document.getElementById('gh-sync-badge');
    if (el) {
      el.textContent = text;
      el.className = `badge ${badgeClass} hide-sm`;
    }
    const pill = document.getElementById('widget-sync-pill');
    if (pill) {
      pill.textContent = text;
      pill.className = `badge ${badgeClass}`;
    }
  }

  function renderGhSyncUI() {
    const auth = loadGhAuth();
    const accBadge = document.getElementById('gh-account-badge');
    const gistEl = document.getElementById('gh-gist-status');
    if (accBadge) {
      accBadge.textContent = auth?.login ? `@${auth.login}` : 'Signed Out';
      accBadge.className = `badge ${auth?.login ? 'badge-success' : 'badge-secondary'}`;
    }
    if (gistEl) {
      gistEl.textContent = auth?.gistId ? `Connected (${auth.gistId.slice(0, 8)}…)` : 'Not connected';
    }
    if (!auth?.token) {
      setSyncBadge('Locked', 'badge-secondary');
    }
  }

  async function ghFetch(path, token, opts = {}) {
    const res = await fetch(`https://api.github.com${path}`, {
      ...opts,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        ...(opts.body ? { 'Content-Type': 'application/json' } : {}),
        ...(opts.headers || {})
      }
    });
    if (!res.ok) {
      const msg = await res.text().catch(() => res.statusText);
      throw new Error(`GitHub API ${res.status}: ${msg}`);
    }
    return res.json();
  }

  async function verifyAndInitGitHub(token) {
    const user = await ghFetch('/user', token);
    if (!user?.login || user.login.toLowerCase() !== OWNER_GITHUB_LOGIN) {
      throw new Error(`Access denied: locked to @${OWNER_GITHUB_LOGIN} (got @${user?.login || 'unknown'}).`);
    }

    // Find existing private Orbit Gist
    const gists = await ghFetch('/gists?per_page=50', token);
    let target = gists.find((g) => !g.public && g.files && g.files[GIST_FILENAME]);

    if (!target) {
      target = await ghFetch('/gists', token, {
        method: 'POST',
        body: JSON.stringify({
          description: GIST_DESC,
          public: false,
          files: {
            [GIST_FILENAME]: { content: JSON.stringify(data, null, 2) }
          }
        })
      });
    } else {
      const fullGist = await ghFetch(`/gists/${target.id}`, token);
      const fileContent = fullGist.files?.[GIST_FILENAME]?.content;
      if (fileContent) {
        const remote = JSON.parse(fileContent);
        if (remote && typeof remote === 'object') {
          data = {
            dailyHabits: Array.isArray(remote.dailyHabits) ? remote.dailyHabits : [],
            dailyTasks: Array.isArray(remote.dailyTasks) ? remote.dailyTasks : [],
            weeklyGoals: Array.isArray(remote.weeklyGoals) ? remote.weeklyGoals : [],
            monthlyGoals: Array.isArray(remote.monthlyGoals) ? remote.monthlyGoals : [],
            settings: { ...data.settings, ...(remote.settings || {}) },
            auth: data.auth
          };
          saveState(true);
        }
      }
    }

    saveGhAuth({ token, login: user.login, gistId: target.id });
    setSyncBadge('Synced', 'badge-success');
    applyTheme();
    renderAll();
    renderSecurityUI();
  }

  async function pullFromGist(silent = true) {
    const auth = loadGhAuth();
    if (!auth?.token || !auth?.gistId) return;
    if (!navigator.onLine) {
      setSyncBadge('Offline', 'badge-warning');
      return;
    }
    try {
      setSyncBadge('Syncing…', 'badge-secondary');
      const fullGist = await ghFetch(`/gists/${auth.gistId}`, auth.token);
      const fileContent = fullGist.files?.[GIST_FILENAME]?.content;
      if (fileContent) {
        const remote = JSON.parse(fileContent);
        if (remote && typeof remote === 'object') {
          data = {
            dailyHabits: Array.isArray(remote.dailyHabits) ? remote.dailyHabits : [],
            dailyTasks: Array.isArray(remote.dailyTasks) ? remote.dailyTasks : [],
            weeklyGoals: Array.isArray(remote.weeklyGoals) ? remote.weeklyGoals : [],
            monthlyGoals: Array.isArray(remote.monthlyGoals) ? remote.monthlyGoals : [],
            settings: { ...data.settings, ...(remote.settings || {}) },
            auth: data.auth
          };
          saveState(true);
          applyTheme();
          renderAll();
        }
      }
      setSyncBadge('Synced', 'badge-success');
      if (!silent) showToast('Synced with private GitHub Gist.');
    } catch {
      setSyncBadge('Sync Error', 'badge-warning');
      if (!silent) showToast('Could not sync with GitHub Gist.');
    }
  }

  async function pushToGist() {
    const auth = loadGhAuth();
    if (!auth?.token || !auth?.gistId) return;
    if (!navigator.onLine) {
      setSyncBadge('Offline', 'badge-warning');
      return;
    }
    try {
      setSyncBadge('Syncing…', 'badge-secondary');
      const syncPayload = { ...data, auth: undefined };
      await ghFetch(`/gists/${auth.gistId}`, auth.token, {
        method: 'PATCH',
        body: JSON.stringify({
          files: {
            [GIST_FILENAME]: { content: JSON.stringify(syncPayload, null, 2) }
          }
        })
      });
      setSyncBadge('Synced', 'badge-success');
    } catch {
      setSyncBadge('Sync Error', 'badge-warning');
    }
  }

  function scheduleGistSync() {
    const auth = loadGhAuth();
    if (!auth?.token || !auth?.gistId) return;
    clearTimeout(ghSyncTimer);
    ghSyncTimer = setTimeout(pushToGist, 1400);
  }

  function requireGitHubLogin() {
    const auth = loadGhAuth();
    const screen = document.getElementById('gh-auth-screen');
    if (!auth?.token) {
      screen.classList.remove('hidden');
      setTimeout(() => document.getElementById('gh-token-input')?.focus(), 50);
      return false;
    }
    screen.classList.add('hidden');
    return true;
  }

  // Register Service Worker
  if ('serviceWorker' in navigator && (location.protocol === 'http:' || location.protocol === 'https:')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Boot
  applyTheme();
  initAnalogClockFace();
  bindEvents();
  applyUrlParams();
  saveState(true);
  renderAll();
  renderSecurityUI();
  renderGhSyncUI();

  // GitHub Auth & Sync Event Bindings
  document.getElementById('gh-auth-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const tokenInput = document.getElementById('gh-token-input');
    const errEl = document.getElementById('gh-auth-error');
    const submitBtn = document.getElementById('gh-auth-submit');
    const token = tokenInput.value.trim();
    if (!token) return;

    errEl.classList.add('hidden');
    submitBtn.disabled = true;
    submitBtn.textContent = 'Verifying…';
    try {
      await verifyAndInitGitHub(token);
      tokenInput.value = '';
      document.getElementById('gh-auth-screen').classList.add('hidden');
      showToast('Signed in & synced with private GitHub Gist!');
    } catch (err) {
      errEl.textContent = err.message || 'Authentication failed.';
      errEl.classList.remove('hidden');
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Verify & Sync with GitHub';
    }
  });

  document.getElementById('gh-sync-now-btn').addEventListener('click', async () => {
    await pushToGist();
    await pullFromGist(false);
  });

  document.getElementById('gh-signout-btn').addEventListener('click', () => {
    if (!confirm('Sign out of GitHub on this device?')) return;
    saveGhAuth(null);
    requireGitHubLogin();
    showToast('Signed out.');
  });

  if (requireGitHubLogin()) {
    pullFromGist(true);
  }
  if (data.auth && data.auth.enabled && data.auth.hash) {
    lockApp();
  }

  window.addEventListener('online', () => {
    pushToGist();
  });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) updateClockTick(true);
  });

  setInterval(() => updateClockTick(false), 250);
  setInterval(checkReminders, 15000);
})();
