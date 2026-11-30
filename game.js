// ============================================================
//  HERO RUN — Daily 7-Prompt Marvel & DC Trivia
//  Krillion-style Flash City Runner (below QnA)
//  Full-Screen Sector-Themed City Traversal + Mature Noir UI
// ============================================================

(function () {
  "use strict";

  // ─── Constants ───
  const QUESTIONS_PER_DAY = 7;
  const TIME_LIMIT = 25;
  const MAX_DAILY_DIST = QUESTIONS_PER_DAY * 1000; // 7,000m
  const EPOCH_UTC_DAY = Math.floor(Date.UTC(2026, 0, 1) / 86400000);
  const SHARE_URL = "https://playherorun.vercel.app";
  const STORAGE_KEY = "heroRun_progress_v2";
  const PREFS_KEY = "heroRun_prefs";
  const STREAK_KEY = "heroRun_streak";

  const TIER_DATA = {
    0: { name: "STALLED",            key: "miss",      shape: "✕", emoji: "⬛", dist: 0,    crowd: "Missed",                     warpLabel: "TIMELINE GLITCH" },
    1: { name: "STREET LEVEL",       key: "common",    shape: "●", emoji: "🟩", dist: 200,  crowd: "Common pick (~45% of fans)", warpLabel: "BLOCK DASH" },
    2: { name: "VETERAN",            key: "uncommon",  shape: "◆", emoji: "🟦", dist: 400,  crowd: "Solid pull (~22% of fans)",  warpLabel: "AVENUE SURGE" },
    3: { name: "DEEP LORE",          key: "rare",      shape: "▲", emoji: "🟪", dist: 600,  crowd: "Rare lore (~10% of fans)",   warpLabel: "SKYLINE BLITZ" },
    4: { name: "OBSCURE CUT",        key: "epic",      shape: "★", emoji: "🟧", dist: 800,  crowd: "Deep cut (~3% of fans)",     warpLabel: "SONIC BOOM" },
    5: { name: "ONE IN A MULTIVERSE",key: "legendary", shape: "✦", emoji: "🟨", dist: 1000, crowd: "Ultra rare (<1% of fans)",   warpLabel: "SPEED FORCE BREACH" },
  };

  // 5 City Themes matching distance milestones (0m -> 7,000m)
  const CITY_ZONES = [
    {
      index: 0, min: 0, max: 1400, name: "HELL'S KITCHEN",
      skyTop: [12, 8, 12], skyBot: [34, 14, 20],
      farFill: "#190d14", nearFill: "#0c080d", roofEdge: "#2c1620",
      winA: "rgba(234, 150, 74, 0.48)", winB: "rgba(200, 30, 43, 0.36)",
      haze: "rgba(180, 32, 48, 0.16)", accent: "#c81e2b",
    },
    {
      index: 1, min: 1400, max: 2800, name: "CENTRAL CITY",
      skyTop: [8, 13, 26], skyBot: [19, 32, 60],
      farFill: "#111c36", nearFill: "#090f1e", roofEdge: "#213662",
      winA: "rgba(234, 179, 8, 0.45)", winB: "rgba(96, 165, 250, 0.4)",
      haze: "rgba(59, 130, 246, 0.16)", accent: "#eab308",
    },
    {
      index: 2, min: 2800, max: 4200, name: "GOTHAM HARBOR",
      skyTop: [7, 10, 14], skyBot: [17, 26, 30],
      farFill: "#10181d", nearFill: "#070a0e", roofEdge: "#22313a",
      winA: "rgba(212, 166, 74, 0.34)", winB: "rgba(100, 140, 140, 0.28)",
      haze: "rgba(56, 84, 92, 0.22)", accent: "#94a3b8",
    },
    {
      index: 3, min: 4200, max: 5600, name: "METROPOLIS CORE",
      skyTop: [10, 16, 32], skyBot: [34, 38, 66],
      farFill: "#16203a", nearFill: "#0b1122", roofEdge: "#35446b",
      winA: "rgba(250, 204, 21, 0.5)", winB: "rgba(147, 197, 253, 0.38)",
      haze: "rgba(212, 166, 74, 0.16)", accent: "#d4a64a",
    },
    {
      index: 4, min: 5600, max: Infinity, name: "WATCHTOWER RIDGE",
      skyTop: [9, 6, 22], skyBot: [28, 15, 52],
      farFill: "#191032", nearFill: "#0a0716", roofEdge: "#3a2568",
      winA: "rgba(234, 179, 8, 0.52)", winB: "rgba(167, 139, 250, 0.45)",
      haze: "rgba(124, 58, 237, 0.2)", accent: "#a855f7",
    },
  ];

  const DAILY_RANKS = [
    { max: 1500,     name: "ROOKIE RUNNER",       key: "rookie" },
    { max: 2800,     name: "VIGILANTE",           key: "vigilante" },
    { max: 4200,     name: "METROPOLIS GUARDIAN", key: "guardian" },
    { max: 5500,     name: "SPEED FORCE MASTER",  key: "speedforce" },
    { max: Infinity, name: "ONE IN A MULTIVERSE", key: "multiverse" },
  ];

  const ABBREV_MAP = {
    dr: "doctor", mr: "mister", mrs: "missus", ms: "miss",
    prof: "professor", capt: "captain", cpt: "captain", gen: "general",
    sgt: "sergeant", lt: "lieutenant", st: "saint", vs: "versus", v: "versus",
    "2": "two", "3": "three", "4": "four", "6": "six",
  };

  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerpRGB(c1, c2, t) {
    return `rgb(${Math.round(lerp(c1[0], c2[0], t))}, ${Math.round(lerp(c1[1], c2[1], t))}, ${Math.round(lerp(c1[2], c2[2], t))})`;
  }

  // ─── Seeded RNG (mulberry32) ───
  function seededRNG(seed) {
    return function () {
      seed |= 0;
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function getDayNumber() {
    return Math.floor(Date.now() / 86400000) - EPOCH_UTC_DAY;
  }

  function getUTCDateKey(offsetDays = 0) {
    const d = new Date(Date.now() + offsetDays * 86400000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  function getTodayKey() {
    return getUTCDateKey(0);
  }

  function getYesterdayKey() {
    return getUTCDateKey(-1);
  }

  function getLegacyLocalDateKey(offsetDays = 0) {
    const d = new Date(Date.now() + offsetDays * 86400000);
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  function formatCountdownToUTCMidnight() {
    const now = Date.now();
    const nextMidnight = (Math.floor(now / 86400000) + 1) * 86400000;
    const sec = Math.max(0, Math.floor((nextMidnight - now) / 1000));
    const h = String(Math.floor(sec / 3600)).padStart(2, "0");
    const m = String(Math.floor((sec % 3600) / 60)).padStart(2, "0");
    const s = String(sec % 60).padStart(2, "0");
    return `${h}:${m}:${s}`;
  }

  function shuffleWithSeed(arr, rng) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // ─── Normalization & Typo-Tolerant Matching ───
  function normalize(str) {
    return String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/&/g, " and ")
      .replace(/['’`]/g, "")
      .replace(/[-_./\\:;!?]+/g, " ")
      .replace(/[^a-z0-9 ]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  function expandAbbreviations(spaced) {
    return spaced.split(" ").map((w) => ABBREV_MAP[w] || w).join(" ");
  }

  function stripLeadingArticle(spaced) {
    return spaced.replace(/^(the|a|an)\s+/, "").trim();
  }

  function buildVariants(raw) {
    const base = normalize(raw);
    if (!base) return [];

    const candidates = new Set([base]);
    candidates.add(expandAbbreviations(base));
    for (const c of [...candidates]) {
      const stripped = stripLeadingArticle(c);
      if (stripped) candidates.add(stripped);
    }

    const forms = [];
    const seen = new Set();
    for (const spaced of candidates) {
      if (!seen.has("s:" + spaced)) {
        seen.add("s:" + spaced);
        forms.push({ text: spaced, compact: false });
      }
      const compact = spaced.replace(/\s+/g, "");
      if (compact && compact !== spaced && !seen.has("c:" + compact)) {
        seen.add("c:" + compact);
        forms.push({ text: compact, compact: true });
      }
    }
    return forms;
  }

  function damerauLevenshtein(a, b) {
    const m = a.length, n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;

    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;

    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        let val = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
        if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
          val = Math.min(val, dp[i - 2][j - 2] + 1);
        }
        dp[i][j] = val;
      }
    }
    return dp[m][n];
  }

  function getAllowedErrors(lenA, lenB) {
    const maxLen = Math.max(lenA, lenB);
    const minLen = Math.min(lenA, lenB);
    if (maxLen <= 3 || minLen <= 2) return 0;
    if (maxLen <= 5) return 1;
    if (maxLen <= 9) return 2;
    return Math.max(2, Math.floor(maxLen * 0.28));
  }

  function matchAnswer(input, prompt) {
    const inputForms = buildVariants(input);
    if (inputForms.length === 0) return null;

    for (const ans of prompt.answers) {
      for (const name of ans.names) {
        const targetForms = buildVariants(name);
        for (const u of inputForms) {
          for (const t of targetForms) {
            if (u.text === t.text) {
              return { answer: ans, matchedName: ans.names[0], distance: 0 };
            }
          }
        }
      }
    }

    let bestMatch = null;
    let bestScore = Infinity;

    for (const ans of prompt.answers) {
      for (const name of ans.names) {
        const targetForms = buildVariants(name);
        for (const u of inputForms) {
          for (const t of targetForms) {
            const threshold = getAllowedErrors(u.text.length, t.text.length);
            if (threshold === 0) continue;
            if (Math.abs(u.text.length - t.text.length) > threshold) continue;

            const dist = damerauLevenshtein(u.text, t.text);
            if (dist <= threshold) {
              const score = dist + Math.abs(u.text.length - t.text.length) * 0.01;
              if (score < bestScore) {
                bestScore = score;
                bestMatch = { answer: ans, matchedName: ans.names[0], distance: dist };
              }
            }
          }
        }
      }
    }
    return bestMatch;
  }

  function formatDisplayName(str) {
    if (!str) return "";
    return str.split(" ").map((w) => (w.length ? w[0].toUpperCase() + w.slice(1) : "")).join(" ");
  }

  // ─── Retro 8-Bit Sound Engine ───
  const retroAudio = {
    ctx: null,
    ensure() {
      if (!state.prefs.sound) return null;
      try {
        if (!this.ctx) {
          const AC = window.AudioContext || window.webkitAudioContext;
          if (!AC) return null;
          this.ctx = new AC();
        }
        if (this.ctx.state === "suspended") this.ctx.resume();
        return this.ctx;
      } catch (e) {
        return null;
      }
    },
    tone(freq, dur, type = "square", delay = 0, vol = 0.035) {
      const ctx = this.ensure();
      if (!ctx) return;
      try {
        const t = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(vol, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur);
      } catch (e) {}
    },
    wrong() {
      this.tone(165, 0.08, "sawtooth", 0, 0.04);
      this.tone(125, 0.11, "sawtooth", 0.07, 0.04);
    },
    tick() {
      this.tone(660, 0.04, "square", 0, 0.02);
    },
    success(rarity) {
      const notes = [330, 440, 554, 659, 880];
      const count = Math.min(notes.length, rarity + 1);
      for (let i = 0; i < count; i++) {
        this.tone(notes[i], 0.11, "square", i * 0.06, 0.04);
      }
    },
    miss() {
      this.tone(220, 0.11, "triangle", 0, 0.035);
      this.tone(150, 0.16, "triangle", 0.09, 0.035);
    },
    runComplete() {
      [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.13, "square", i * 0.085, 0.04));
    },
  };

  // ─── State ───
  const state = {
    activeDateKey: getTodayKey(),
    todaysPrompts: [],
    currentQuestion: 0,
    results: [],
    totalDist: 0,
    completed: false,
    timerInterval: null,
    countdownInterval: null,
    timerEndTime: 0,
    lastTickSec: TIME_LIMIT,
    isSubmitting: false,
    isTraversing: false,
    wrongGuesses: [],
    streak: { count: 0, lastDate: "" },
    prefs: { sound: true, colorblind: false, motion: true },
  };

  // ─── DOM Refs ───
  const $ = (id) => document.getElementById(id);
  const screens = {
    title: $("screen-title"),
    game: $("screen-game"),
    result: $("screen-result"),
    dailySummary: $("screen-daily-summary"),
  };

  // ─── Full-Screen Dynamic Sector-Themed City World (#city-bg) ───
  const cityBG = {
    canvas: null,
    ctx: null,
    width: 0,
    height: 0,
    farScroll: 0,
    nearScroll: 0,
    speed: 0.45,
    targetSpeed: 0.45,
    themePos: 0,        // smoothly transitions 0 -> 4 as Flash crosses sectors
    targetThemePos: 0,
    tick: 0,
    farBuildings: [],
    nearBuildings: [],
    stars: [],
    init() {
      this.canvas = $("city-bg");
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext("2d");
      this.resize();
      window.addEventListener("resize", () => this.resize());
      this.buildSkyline();
      this.loop();
    },
    resize() {
      if (!this.canvas) return;
      this.width = this.canvas.width = window.innerWidth;
      this.height = this.canvas.height = window.innerHeight;
      this.buildSkyline();
    },
    buildSkyline() {
      const span = (this.width || 1200) * 2;
      this.farBuildings = [];
      let x = 0;
      let idx = 0;
      while (x < span) {
        const w = 38 + Math.floor(Math.random() * 58);
        const h = 120 + Math.floor(Math.random() * 210);
        this.farBuildings.push({
          x, w, h,
          spire: idx % 5 === 1,
          dome: idx % 7 === 3,
          globe: idx % 9 === 4,
          waterTower: idx % 4 === 2,
          bridgeTower: idx % 8 === 0,
        });
        x += w + 4;
        idx++;
      }

      this.nearBuildings = [];
      x = 0;
      idx = 0;
      while (x < span) {
        const w = 48 + Math.floor(Math.random() * 72);
        const h = 80 + Math.floor(Math.random() * 170);
        const wins = [];
        for (let wy = 14; wy < h - 18; wy += 16) {
          for (let wx = 8; wx < w - 10; wx += 12) {
            if (Math.random() < 0.3) {
              wins.push({ wx, wy, alt: Math.random() < 0.4 });
            }
          }
        }
        this.nearBuildings.push({ x, w, h, wins, waterTower: idx % 3 === 1, gothic: idx % 4 === 0 });
        x += w + 6;
        idx++;
      }

      this.stars = Array.from({ length: 70 }, () => ({
        x: Math.random() * (this.width || 1200),
        y: Math.random() * ((this.height || 800) * 0.65),
        size: Math.random() < 0.25 ? 3 : 2,
        twinkle: Math.random() * Math.PI * 2,
      }));
    },
    setSectorTarget(dist) {
      const zone = getZoneForDist(dist);
      this.targetThemePos = zone.index;
    },
    boostSprint(rarity) {
      if (!state.prefs.motion) return;
      this.speed = 20 + rarity * 7;
    },
    loop() {
      const { ctx, width, height } = this;
      if (!ctx) return;
      this.tick++;

      this.speed += (this.targetSpeed - this.speed) * 0.045;
      this.themePos += (this.targetThemePos - this.themePos) * (state.prefs.motion ? 0.04 : 1);

      const effectiveSpeed = state.prefs.motion ? this.speed : 0;
      const span = width * 2;
      this.farScroll = (this.farScroll + effectiveSpeed * 0.5) % (span / 2 || 1);
      this.nearScroll = (this.nearScroll + effectiveSpeed * 1.25) % (span / 2 || 1);

      // Blend between adjacent city themes smoothly
      const idxA = Math.min(CITY_ZONES.length - 1, Math.max(0, Math.floor(this.themePos)));
      const idxB = Math.min(CITY_ZONES.length - 1, idxA + 1);
      const frac = this.themePos - idxA;
      const themeA = CITY_ZONES[idxA];
      const themeB = CITY_ZONES[idxB];
      const domTheme = frac > 0.5 ? themeB : themeA;

      // 1. Dynamic City Sky Gradient
      const skyGrad = ctx.createLinearGradient(0, 0, 0, height);
      skyGrad.addColorStop(0, lerpRGB(themeA.skyTop, themeB.skyTop, frac));
      skyGrad.addColorStop(1, lerpRGB(themeA.skyBot, themeB.skyBot, frac));
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Sector-Specific Sky Atmosphere
      // Watchtower Ridge (Sector 4): crisp cosmic starfield + nebula band
      if (this.themePos > 2.6) {
        const starAlpha = Math.min(1, (this.themePos - 2.6) / 1.1);
        for (const s of this.stars) {
          const sx = (s.x - this.farScroll * 0.25 + width) % width;
          const tw = 0.45 + 0.55 * Math.sin(this.tick * 0.04 + s.twinkle);
          ctx.fillStyle = `rgba(235, 225, 255, ${starAlpha * tw * 0.75})`;
          ctx.fillRect(Math.round(sx), Math.round(s.y), s.size, s.size);
        }
      }

      // Gotham Harbor (Sector 2): sweeping misty searchlight beam + drifting blimp
      if (this.themePos > 1.3 && this.themePos < 3.1) {
        const gAlpha = 1 - Math.abs(this.themePos - 2) / 1.05;
        if (gAlpha > 0.05) {
          ctx.save();
          const beamX = width * 0.72;
          const beamY = height * 0.85;
          const sway = Math.sin(this.tick * 0.015) * 0.22 - 0.55;
          ctx.translate(beamX, beamY);
          ctx.rotate(sway);
          const bGrad = ctx.createLinearGradient(0, 0, 0, -height * 0.8);
          bGrad.addColorStop(0, `rgba(212, 166, 74, ${0.14 * gAlpha})`);
          bGrad.addColorStop(1, "rgba(212, 166, 74, 0)");
          ctx.fillStyle = bGrad;
          ctx.beginPath();
          ctx.moveTo(-12, 0);
          ctx.lineTo(-110, -height * 0.85);
          ctx.lineTo(110, -height * 0.85);
          ctx.lineTo(12, 0);
          ctx.closePath();
          ctx.fill();
          ctx.restore();

          // Distant pixel blimp
          const blimpX = ((width * 0.25 - this.farScroll * 0.45) % width + width) % width;
          const blimpY = Math.round(height * 0.22);
          ctx.fillStyle = `rgba(18, 28, 34, ${0.85 * gAlpha})`;
          ctx.fillRect(Math.round(blimpX), blimpY, 46, 14);
          ctx.fillRect(Math.round(blimpX + 6), blimpY - 4, 34, 4);
          ctx.fillRect(Math.round(blimpX + 14), blimpY + 14, 18, 4);
        }
      }

      // Horizon atmospheric glow
      const hGrad = ctx.createLinearGradient(0, height * 0.45, 0, height);
      hGrad.addColorStop(0, "rgba(0,0,0,0)");
      hGrad.addColorStop(1, domTheme.haze);
      ctx.fillStyle = hGrad;
      ctx.fillRect(0, 0, width, height);

      // 3. Far City Skyline + Sector Landmarks
      ctx.fillStyle = domTheme.farFill;
      for (const b of this.farBuildings) {
        const bx = b.x - this.farScroll;
        const drawX = bx < -b.w ? bx + span / 2 : bx;
        if (drawX > width) continue;
        const rx = Math.round(drawX);
        const top = height - b.h;
        ctx.fillRect(rx, top, b.w, b.h);

        // Sector-specific skyline architecture
        if (domTheme.index === 0 && b.waterTower) {
          // Hell's Kitchen rooftop water towers
          ctx.fillRect(rx + 8, top - 16, 14, 10);
          ctx.fillRect(rx + 10, top - 20, 10, 4);
          ctx.fillRect(rx + 10, top - 6, 2, 6);
          ctx.fillRect(rx + 18, top - 6, 2, 6);
        } else if (domTheme.index === 1 && b.bridgeTower) {
          // Central City suspension bridge / S.T.A.R. Labs towers
          ctx.fillRect(rx + b.w / 2 - 3, top - 34, 6, 34);
          ctx.fillStyle = "rgba(234, 179, 8, 0.35)";
          ctx.fillRect(rx + b.w / 2 - 1, top - 36, 2, 4);
          ctx.fillStyle = domTheme.farFill;
        } else if (domTheme.index === 2 && b.spire) {
          // Gotham gothic needle spires
          ctx.fillRect(rx + b.w / 2 - 4, top - 20, 8, 20);
          ctx.fillRect(rx + b.w / 2 - 1, top - 44, 2, 24);
        } else if (domTheme.index === 3 && b.globe) {
          // Metropolis Daily Planet-style globe spire
          ctx.fillRect(rx + b.w / 2 - 2, top - 16, 4, 16);
          ctx.fillStyle = "rgba(212, 166, 74, 0.45)";
          ctx.fillRect(rx + b.w / 2 - 9, top - 32, 18, 16);
          ctx.fillStyle = domTheme.farFill;
        } else if (domTheme.index === 4 && (b.dome || b.spire)) {
          // Watchtower futuristic citadel domes & beacons
          ctx.fillRect(rx + 6, top - 12, b.w - 12, 12);
          ctx.fillStyle = "rgba(167, 139, 250, 0.48)";
          ctx.fillRect(rx + b.w / 2 - 2, top - 24, 4, 12);
          ctx.fillStyle = domTheme.farFill;
        }
      }

      // 4. Near City Skyline + Sector-Colored Windows
      for (const b of this.nearBuildings) {
        const bx = b.x - this.nearScroll;
        const drawX = bx < -b.w ? bx + span / 2 : bx;
        if (drawX > width) continue;
        const rx = Math.round(drawX);
        const top = height - b.h;
        ctx.fillStyle = domTheme.nearFill;
        ctx.fillRect(rx, top, b.w, b.h);
        ctx.fillStyle = domTheme.roofEdge;
        ctx.fillRect(rx, top, b.w, 3);

        if (domTheme.index === 0 && b.waterTower) {
          ctx.fillStyle = domTheme.nearFill;
          ctx.fillRect(rx + 10, top - 12, 12, 8);
          ctx.fillRect(rx + 12, top - 4, 2, 4);
          ctx.fillRect(rx + 18, top - 4, 2, 4);
        }
        if (domTheme.index === 2 && b.gothic) {
          ctx.fillStyle = domTheme.nearFill;
          ctx.fillRect(rx + 4, top - 10, 6, 10);
          ctx.fillRect(rx + b.w - 10, top - 10, 6, 10);
        }

        for (const win of b.wins) {
          ctx.fillStyle = win.alt ? domTheme.winB : domTheme.winA;
          ctx.fillRect(rx + win.wx, top + win.wy, 5, 7);
        }
      }

      // 5. High-Speed Motion Lines directly across the moving city when sprinting!
      if (effectiveSpeed > 3 && state.prefs.motion) {
        const streakIntensity = Math.min(1, (effectiveSpeed - 3) / 28);
        ctx.globalAlpha = streakIntensity * 0.55;
        for (let i = 0; i < 18; i++) {
          const sy = ((i * 67 + this.tick * 13) % Math.max(200, height));
          const sx = ((width - ((this.tick * (22 + (i % 5) * 6) + i * 130) % (width + 240))));
          ctx.fillStyle = i % 2 === 0 ? "#eab308" : domTheme.accent;
          ctx.fillRect(Math.round(sx), Math.round(sy), 65 + (i % 4) * 35, 2);
        }
        ctx.globalAlpha = 1;
      }

      requestAnimationFrame(() => this.loop());
    },
  };

  // ─── Krillion-Style Flash City Runner (Positioned Below QnA) ───
  const flashRunner = {
    canvas: null,
    ctx: null,
    width: 0,
    height: 70,
    animatedDist: 0,
    targetDist: 0,
    sprinting: false,
    tickCount: 0,
    skylinePattern: [],
    init() {
      this.canvas = $("city-runner-canvas");
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext("2d");
      this.resize();
      window.addEventListener("resize", () => this.resize());
      this.generateTrackSkyline();
      this.loop();
    },
    resize() {
      if (!this.canvas) return;
      const rect = this.canvas.parentElement.getBoundingClientRect();
      this.width = this.canvas.width = Math.max(300, Math.floor(rect.width));
      this.height = this.canvas.height = 70;
    },
    generateTrackSkyline() {
      this.skylinePattern = [];
      let x = 0;
      for (let i = 0; i < 65; i++) {
        const w = 13 + ((i * 19) % 20);
        const h = 12 + ((i * 23) % 26);
        const zoneIdx = Math.min(4, Math.floor(i / 13));
        this.skylinePattern.push({ x, w, h, zoneIdx, landmark: i % 13 === 6 });
        x += w + 4;
      }
    },
    setDistance(dist, snap = false) {
      this.targetDist = Math.min(MAX_DAILY_DIST, Math.max(0, dist));
      if (snap) this.animatedDist = this.targetDist;
    },
    drawPixelFlash(ctx, x, y, frame, sprinting) {
      const px = Math.round(x);
      const py = Math.round(y);
      const p = 2;

      if (sprinting) {
        for (let echo = 2; echo >= 1; echo--) {
          ctx.globalAlpha = echo === 1 ? 0.45 : 0.22;
          ctx.fillStyle = "#c81e2b";
          ctx.fillRect(px - echo * 12, py - 10 * p, 6 * p, 10 * p);
          ctx.fillStyle = "#eab308";
          ctx.fillRect(px - echo * 16 - 4, py - 6 * p, 11, 2);
          ctx.fillRect(px - echo * 14 - 8, py - 3 * p, 15, 2);
        }
        ctx.globalAlpha = 1;
      }

      ctx.fillStyle = "rgba(0, 0, 0, 0.5)";
      ctx.fillRect(px - 6, py - 1, 16, 3);

      // Cowl + jaw + golden ear bolt
      ctx.fillStyle = "#c81e2b";
      ctx.fillRect(px + 2 * p, py - 12 * p, 5 * p, 4 * p);
      ctx.fillStyle = "#f1c27d";
      ctx.fillRect(px + 4 * p, py - 9 * p, 3 * p, 1 * p);
      ctx.fillStyle = "#eab308";
      ctx.fillRect(px + 1 * p, py - 11 * p, 2 * p, 1 * p);
      ctx.fillRect(px + 0 * p, py - 12 * p, 1 * p, 1 * p);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(px + 5 * p, py - 11 * p, 1 * p, 1 * p);

      // Suit torso + lightning crest
      ctx.fillStyle = "#c81e2b";
      ctx.fillRect(px + 2 * p, py - 8 * p, 4 * p, 4 * p);
      ctx.fillStyle = "#fde047";
      ctx.fillRect(px + 4 * p, py - 7 * p, 2 * p, 2 * p);

      const stride = frame % 2 === 0;
      ctx.fillStyle = "#c81e2b";
      if (stride) {
        ctx.fillRect(px + 6 * p, py - 7 * p, 2 * p, 1 * p);
        ctx.fillRect(px + 0 * p, py - 7 * p, 2 * p, 1 * p);
        ctx.fillRect(px + 5 * p, py - 4 * p, 2 * p, 2 * p);
        ctx.fillRect(px + 1 * p, py - 4 * p, 2 * p, 2 * p);
        ctx.fillStyle = "#eab308";
        ctx.fillRect(px + 6 * p, py - 2 * p, 2 * p, 2 * p);
        ctx.fillRect(px + 0 * p, py - 2 * p, 2 * p, 2 * p);
      } else {
        ctx.fillRect(px + 5 * p, py - 6 * p, 2 * p, 1 * p);
        ctx.fillRect(px + 1 * p, py - 8 * p, 2 * p, 1 * p);
        ctx.fillRect(px + 3 * p, py - 4 * p, 2 * p, 2 * p);
        ctx.fillRect(px + 2 * p, py - 4 * p, 2 * p, 2 * p);
        ctx.fillStyle = "#eab308";
        ctx.fillRect(px + 3 * p, py - 2 * p, 2 * p, 2 * p);
        ctx.fillRect(px + 1 * p, py - 2 * p, 2 * p, 2 * p);
      }
    },
    loop() {
      const { ctx, width, height } = this;
      if (!ctx) return;
      this.tickCount++;

      const diff = this.targetDist - this.animatedDist;
      if (Math.abs(diff) > 2) {
        this.animatedDist += diff * (state.prefs.motion ? 0.085 : 1);
        this.sprinting = Math.abs(diff) > 12;
      } else {
        this.animatedDist = this.targetDist;
        this.sprinting = false;
      }

      const activeZone = getZoneForDist(this.animatedDist);

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = lerpRGB(activeZone.skyTop, activeZone.skyBot, 0.45);
      ctx.fillRect(0, 0, width, height);

      const totalSpan = this.skylinePattern.length
        ? this.skylinePattern[this.skylinePattern.length - 1].x + 28
        : width;
      const scaleX = width / Math.max(1, totalSpan);
      const roadY = height - 18;

      // Draw each of the 5 city districts along the track route in its own theme!
      for (let i = 0; i < this.skylinePattern.length; i++) {
        const b = this.skylinePattern[i];
        const z = CITY_ZONES[b.zoneIdx];
        const bx = Math.round(b.x * scaleX);
        const bw = Math.max(6, Math.round(b.w * scaleX));
        const by = roadY - b.h;
        ctx.fillStyle = z.farFill;
        ctx.fillRect(bx, by, bw, b.h);
        ctx.fillStyle = z.roofEdge;
        ctx.fillRect(bx, by, bw, 2);
        if (b.landmark) {
          ctx.fillStyle = z.accent;
          ctx.fillRect(bx + Math.floor(bw / 2) - 1, by - 6, 2, 6);
        }
        if (i % 2 === 0 && bw >= 8) {
          ctx.fillStyle = z.winA;
          ctx.fillRect(bx + 3, by + 5, 2, 3);
        }
      }

      // Road & ticks
      ctx.fillStyle = "#121622";
      ctx.fillRect(0, roadY, width, 18);
      ctx.fillStyle = "#2a3347";
      ctx.fillRect(0, roadY, width, 2);

      const padLeft = 20;
      const padRight = 28;
      const usableW = Math.max(60, width - padLeft - padRight);
      ctx.font = "9px 'Silkscreen', monospace";
      for (let km = 0; km <= 7; km++) {
        const mx = Math.round(padLeft + (km / 7) * usableW);
        ctx.fillStyle = "#334155";
        ctx.fillRect(mx, roadY + 2, 1, 5);
        ctx.fillStyle = km === 7 ? "#eab308" : "#64748b";
        ctx.fillText(km === 0 ? "0" : `${km}k`, mx - 4, height - 3);
      }

      const progress = Math.min(1, Math.max(0, this.animatedDist / MAX_DAILY_DIST));
      const runnerX = padLeft + progress * usableW;

      if (progress > 0.002) {
        const trailGrad = ctx.createLinearGradient(padLeft, 0, runnerX, 0);
        trailGrad.addColorStop(0, "rgba(200, 30, 43, 0.38)");
        trailGrad.addColorStop(0.7, "rgba(200, 30, 43, 0.88)");
        trailGrad.addColorStop(1, "#eab308");
        ctx.fillStyle = trailGrad;
        ctx.fillRect(padLeft, roadY + 4, Math.max(2, runnerX - padLeft), 3);
      }

      const animSpeed = this.sprinting ? 4 : 9;
      const frame = state.prefs.motion ? Math.floor(this.tickCount / animSpeed) : 0;
      this.drawPixelFlash(ctx, runnerX - 6, roadY + 4, frame, this.sprinting);

      requestAnimationFrame(() => this.loop());
    },
  };

  let warpRafId = null;

  function getWarpPalette(category, rarity) {
    if (rarity === 0) return { pill: "TIMELINE STALL", primary: "#64748b", secondary: "#c81e2b" };
    if (category === "marvel") return { pill: "MARVEL RUN", primary: "#c81e2b", secondary: "#eab308" };
    if (category === "dc") return { pill: "SPEED FORCE", primary: "#2563eb", secondary: "#eab308" };
    return { pill: "MULTIVERSE CROSSOVER", primary: "#7c3aed", secondary: "#eab308" };
  }

  function stopWarpOverlay() {
    if (warpRafId) {
      cancelAnimationFrame(warpRafId);
      warpRafId = null;
    }
    const canvas = $("warp-canvas");
    const overlay = $("traversal-overlay");
    const app = $("app");
    if (canvas) {
      canvas.classList.remove("active");
      const ctx = canvas.getContext && canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    if (overlay) overlay.classList.remove("active");
    if (app) app.classList.remove("warping-out");
    state.isTraversing = false;
  }

  // Whole-background city sprint traversal (keeps the moving city skyline visible!)
  function playCityTraversal(category, rarity, tier, onRevealScreen, onDone) {
    if (!state.prefs.motion) {
      onRevealScreen();
      onDone();
      return;
    }

    const canvas = $("warp-canvas");
    const overlay = $("traversal-overlay");
    const pill = $("traversal-pill");
    const burst = $("burst-text");
    const sub = $("traversal-sub");
    const app = $("app");

    if (!canvas || !canvas.getContext) {
      onRevealScreen();
      onDone();
      return;
    }

    if (warpRafId) cancelAnimationFrame(warpRafId);
    state.isTraversing = true;
    if (rarity > 0) cityBG.boostSprint(rarity);

    const width = (canvas.width = window.innerWidth);
    const height = (canvas.height = window.innerHeight);
    const ctx = canvas.getContext("2d");

    const palette = getWarpPalette(category, rarity);
    const zone = getZoneForDist(state.totalDist);
    const duration = rarity === 0 ? 500 : 880;
    const revealAt = rarity === 0 ? 280 : 500;
    const streakCount = rarity === 0 ? 18 : 34 + rarity * 12;
    const speedScale = rarity === 0 ? 0.65 : 1.05 + rarity * 0.35;

    pill.textContent = rarity > 0 ? `${palette.pill} • ${zone.name}` : palette.pill;
    pill.className = `traversal-universe-pill ${category}`;
    burst.textContent = tier.warpLabel;
    burst.className = `burst-text ${tier.key}`;
    sub.textContent = rarity > 0 ? `+${tier.dist}m ACROSS CITY` : "0m";

    const bolts = Array.from({ length: streakCount }, () => ({
      x: width + Math.random() * width * 0.5,
      y: Math.random() * height,
      len: 80 + Math.random() * 220,
      h: Math.random() < 0.35 ? 3 : 2,
      speed: (26 + Math.random() * 30) * speedScale,
      color: Math.random() < 0.55 ? palette.secondary : palette.primary,
      alpha: 0.45 + Math.random() * 0.5,
    }));

    app.classList.add("warping-out");
    if (rarity >= 4) {
      app.classList.remove("shake");
      void app.offsetWidth;
      app.classList.add("shake");
    }

    canvas.classList.add("active");
    overlay.classList.add("active");

    let revealed = false;
    const start = performance.now();

    function frame(now) {
      const elapsed = now - start;
      const progress = Math.min(1, elapsed / duration);

      // Transparent clear so the moving city skyline (#city-bg) remains 100% visible!
      ctx.clearRect(0, 0, width, height);

      for (const b of bolts) {
        b.x -= b.speed;
        if (b.x + b.len < 0) {
          b.x = width + Math.random() * 140;
          b.y = Math.random() * height;
        }
        ctx.fillStyle = b.color;
        ctx.globalAlpha = b.alpha * (1 - progress * 0.4);
        ctx.fillRect(Math.round(b.x), Math.round(b.y), Math.round(b.len), b.h);
      }
      ctx.globalAlpha = 1;

      if (!revealed && elapsed >= revealAt) {
        revealed = true;
        app.classList.remove("warping-out");
        onRevealScreen();
      }

      if (progress < 1) {
        warpRafId = requestAnimationFrame(frame);
      } else {
        stopWarpOverlay();
        onDone();
      }
    }

    warpRafId = requestAnimationFrame(frame);
  }

  // ─── Distance & City Zone Sync ───
  function getZoneForDist(dist) {
    return CITY_ZONES.find((z) => dist < z.max) || CITY_ZONES[CITY_ZONES.length - 1];
  }

  function updateDistanceUI(snapRunner = false) {
    const dist = state.totalDist;
    const zone = getZoneForDist(dist);

    const hudDist = $("hud-dist-chip");
    const zoneLabel = $("city-zone-label");
    const readout = $("city-dist-readout");

    if (hudDist) hudDist.textContent = `${dist.toLocaleString()}m`;
    if (zoneLabel) zoneLabel.textContent = `SECTOR: ${zone.name}`;
    if (readout) readout.textContent = `${dist.toLocaleString()}m`;

    cityBG.setSectorTarget(dist);
    if (snapRunner) cityBG.themePos = zone.index;
    flashRunner.setDistance(dist, snapRunner);
    return { dist, zone };
  }

  // ─── Prefs & Streak ───
  function loadPrefs() {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) Object.assign(state.prefs, JSON.parse(raw));
    } catch (e) {}
    applyPrefsUI();
  }

  function savePrefs() {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(state.prefs)); } catch (e) {}
    applyPrefsUI();
  }

  function applyPrefsUI() {
    document.body.classList.toggle("cb-mode", Boolean(state.prefs.colorblind));
    const btnSound = $("btn-sound");
    const btnCb = $("btn-cb");
    const btnMotion = $("btn-motion");
    if (btnSound) {
      btnSound.textContent = state.prefs.sound ? "SFX" : "MUTE";
      btnSound.classList.toggle("on", state.prefs.sound);
    }
    if (btnCb) btnCb.classList.toggle("on", state.prefs.colorblind);
    if (btnMotion) btnMotion.classList.toggle("on", state.prefs.motion);
  }

  function loadStreak() {
    try {
      const raw = localStorage.getItem(STREAK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const validToday = new Set([getTodayKey(), getLegacyLocalDateKey(0)]);
        const validYesterday = new Set([getYesterdayKey(), getLegacyLocalDateKey(-1)]);
        if (validToday.has(parsed.lastDate)) {
          state.streak = { count: Number(parsed.count) || 0, lastDate: getTodayKey() };
        } else if (validYesterday.has(parsed.lastDate)) {
          state.streak = { count: Number(parsed.count) || 0, lastDate: getYesterdayKey() };
        }
      }
    } catch (e) {}
    updateStreakUI();
  }

  function recordStreakForToday() {
    const today = getTodayKey();
    if (state.streak.lastDate === today) return;
    const yesterday = getYesterdayKey();
    state.streak.count = state.streak.lastDate === yesterday ? state.streak.count + 1 : 1;
    state.streak.lastDate = today;
    try { localStorage.setItem(STREAK_KEY, JSON.stringify(state.streak)); } catch (e) {}
    updateStreakUI();
  }

  function updateStreakUI() {
    const el = $("hud-streak-chip");
    if (el) el.textContent = `STK ${state.streak.count}`;
  }

  // ─── Init & Non-Repeating Daily Cycle ───
  function init() {
    loadPrefs();
    loadStreak();
    generateDailyPrompts();
    loadProgress();
    cityBG.init();
    flashRunner.init();
    updateDistanceUI(true);
    updateTitleButton();
    startMidnightCountdown();
    bindEvents();
  }

  function getShuffledCycleDeck(cycle) {
    const seed = (Math.imul(cycle, 2654435761) ^ 0x9e3779b9) >>> 0;
    return shuffleWithSeed(PROMPTS, seededRNG(seed));
  }

  function getSafeCycleDeck(cycle) {
    const daysPerCycle = Math.max(1, Math.floor(PROMPTS.length / QUESTIONS_PER_DAY));
    const deck = getShuffledCycleDeck(cycle);

    if (cycle > 0 && daysPerCycle >= 2) {
      const prevDeck = getShuffledCycleDeck(cycle - 1);
      const prevLastStart = (daysPerCycle - 1) * QUESTIONS_PER_DAY;
      const prevLastSet = new Set(
        prevDeck.slice(prevLastStart, prevLastStart + QUESTIONS_PER_DAY).map((p) => p.question)
      );
      let swapIdx = QUESTIONS_PER_DAY;
      for (let i = 0; i < QUESTIONS_PER_DAY; i++) {
        if (prevLastSet.has(deck[i].question)) {
          while (swapIdx < deck.length && prevLastSet.has(deck[swapIdx].question)) {
            swapIdx++;
          }
          if (swapIdx < deck.length) {
            [deck[i], deck[swapIdx]] = [deck[swapIdx], deck[i]];
            swapIdx++;
          }
        }
      }
    }
    return deck;
  }

  function getPromptsForDay(dayNumber) {
    const daysPerCycle = Math.max(1, Math.floor(PROMPTS.length / QUESTIONS_PER_DAY));
    const cycle = Math.floor(dayNumber / daysPerCycle);
    const dayInCycle = ((dayNumber % daysPerCycle) + daysPerCycle) % daysPerCycle;
    const deck = getSafeCycleDeck(cycle);
    const start = dayInCycle * QUESTIONS_PER_DAY;
    return deck.slice(start, start + QUESTIONS_PER_DAY);
  }

  function generateDailyPrompts() {
    state.activeDateKey = getTodayKey();
    state.todaysPrompts = getPromptsForDay(getDayNumber());
  }

  function refreshCountdownUI() {
    const formatted = formatCountdownToUTCMidnight();
    const summaryEl = $("next-run-countdown");
    const titleEl = $("title-countdown");
    if (summaryEl) {
      summaryEl.innerHTML = `NEXT RUN IN <strong>${formatted}</strong> UTC`;
    }
    if (titleEl) {
      titleEl.style.display = state.completed ? "inline-block" : "none";
      titleEl.innerHTML = `NEXT RUN IN <strong>${formatted}</strong> UTC`;
    }
  }

  function startMidnightCountdown() {
    clearInterval(state.countdownInterval);
    const updateClock = () => {
      const currentKey = getTodayKey();
      if (currentKey !== state.activeDateKey && !screens.game.classList.contains("active") && !state.isTraversing) {
        state.results = [];
        state.totalDist = 0;
        state.completed = false;
        state.currentQuestion = 0;
        generateDailyPrompts();
        loadStreak();
        updateDistanceUI(true);
        updateTitleButton();
        showScreen("title");
      }

      refreshCountdownUI();
    };

    updateClock();
    state.countdownInterval = setInterval(updateClock, 1000);
  }

  // ─── Persistence ───
  function saveProgress() {
    const data = {
      date: getTodayKey(),
      results: state.results,
      totalDist: state.totalDist,
      completed: state.completed,
    };
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) {}
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.date !== getTodayKey()) {
        localStorage.removeItem(STORAGE_KEY);
        return;
      }
      state.results = Array.isArray(data.results) ? data.results : [];
      state.totalDist = Number(data.totalDist) || 0;
      state.completed = Boolean(data.completed || state.results.length >= QUESTIONS_PER_DAY);
      state.currentQuestion = Math.min(QUESTIONS_PER_DAY, state.results.length);
    } catch (e) {
      localStorage.removeItem(STORAGE_KEY);
    }
  }

  function updateTitleButton() {
    const btn = $("btn-play");
    if (!btn) return;
    if (state.completed) {
      btn.textContent = "VIEW THE CATCH";
    } else if (state.results.length > 0) {
      btn.textContent = `RESUME (${state.results.length + 1}/${QUESTIONS_PER_DAY})`;
    } else {
      btn.textContent = "START DAILY RUN";
    }
    refreshCountdownUI();
  }

  // ─── Screen Management ───
  function showScreen(name) {
    Object.values(screens).forEach((s) => s.classList.remove("active"));
    screens[name].classList.add("active");
    const chip = $("hud-progress-chip");
    if (chip) {
      if (name === "game" || name === "result") {
        chip.textContent = `Q${Math.min(QUESTIONS_PER_DAY, state.currentQuestion + 1)} / ${QUESTIONS_PER_DAY}`;
      } else if (state.completed) {
        chip.textContent = "7 / 7 DONE";
      } else {
        chip.textContent = "7 PROMPTS";
      }
    }
  }

  // ─── Event Binding ───
  function bindEvents() {
    $("hud-brand").addEventListener("click", () => {
      clearInterval(state.timerInterval);
      stopWarpOverlay();
      updateTitleButton();
      showScreen("title");
    });

    $("btn-sound").addEventListener("click", () => {
      state.prefs.sound = !state.prefs.sound;
      savePrefs();
    });
    $("btn-cb").addEventListener("click", () => {
      state.prefs.colorblind = !state.prefs.colorblind;
      savePrefs();
    });
    $("btn-motion").addEventListener("click", () => {
      state.prefs.motion = !state.prefs.motion;
      savePrefs();
    });

    $("btn-play").addEventListener("click", () => {
      if (state.completed) {
        showDailySummary();
      } else {
        state.currentQuestion = state.results.length;
        showQuestion();
      }
    });

    $("btn-submit").addEventListener("click", () => submitAnswer(false));
    $("answer-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        e.stopPropagation();
        submitAnswer(false);
      }
    });

    $("btn-next").addEventListener("click", () => nextQuestion());
    $("btn-back-title").addEventListener("click", () => {
      updateTitleButton();
      showScreen("title");
    });
    $("btn-share").addEventListener("click", () => copyShareCard());

    document.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || state.isTraversing) return;
      if (screens.result.classList.contains("active")) {
        e.preventDefault();
        nextQuestion();
      }
    });
  }

  function renderPromptPips() {
    const container = $("prompt-pips");
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < QUESTIONS_PER_DAY; i++) {
      const pip = document.createElement("span");
      pip.className = "pip";
      if (i < state.results.length) {
        pip.classList.add(state.results[i].tierKey);
      } else if (i === state.currentQuestion) {
        pip.classList.add("active");
      }
      container.appendChild(pip);
    }
  }

  // ─── Show Question ───
  function showQuestion() {
    showScreen("game");
    state.isSubmitting = false;
    state.wrongGuesses = [];

    const prompt = state.todaysPrompts[state.currentQuestion];
    renderPromptPips();

    $("question-indicator").textContent = `PROMPT ${state.currentQuestion + 1} / ${QUESTIONS_PER_DAY}`;

    const catBadge = $("category-badge");
    catBadge.textContent = prompt.category.toUpperCase();
    catBadge.className = `category-badge ${prompt.category}`;

    $("question-text").textContent = prompt.question;
    const input = $("answer-input");
    input.value = "";
    input.disabled = false;
    input.classList.remove("input-wrong");
    $("btn-submit").disabled = false;
    $("guess-feedback").textContent = "";
    $("wrong-guesses").innerHTML = "";
    input.focus();

    startTimer();
  }

  // ─── Timer ───
  function startTimer() {
    clearInterval(state.timerInterval);

    const bar = $("timer-bar-fill");
    const text = $("timer-text");

    bar.classList.add("no-transition");
    bar.style.width = "100%";
    bar.classList.remove("warning", "danger");
    bar.getBoundingClientRect();
    bar.classList.remove("no-transition");

    text.className = "timer-badge";
    text.textContent = `${TIME_LIMIT}s`;
    state.lastTickSec = TIME_LIMIT;

    state.timerEndTime = Date.now() + TIME_LIMIT * 1000;

    state.timerInterval = setInterval(() => {
      const remainingMs = Math.max(0, state.timerEndTime - Date.now());
      const remainingSec = Math.ceil(remainingMs / 1000);
      const remainingRatio = remainingMs / (TIME_LIMIT * 1000);

      text.textContent = `${remainingSec}s`;
      bar.style.width = `${Math.max(0, remainingRatio * 100)}%`;

      if (remainingSec <= 5) {
        bar.classList.add("danger");
        bar.classList.remove("warning");
        text.classList.add("danger");
        text.classList.remove("warning");
        if (remainingSec > 0 && remainingSec < state.lastTickSec) {
          retroAudio.tick();
        }
      } else if (remainingSec <= 10) {
        bar.classList.add("warning");
        text.classList.add("warning");
      }

      state.lastTickSec = remainingSec;

      if (remainingMs <= 0) {
        clearInterval(state.timerInterval);
        submitAnswer(true);
      }
    }, 100);
  }

  function rejectGuess(message, rawGuess) {
    const input = $("answer-input");
    const feedback = $("guess-feedback");

    retroAudio.wrong();
    input.classList.remove("input-wrong");
    void input.offsetWidth;
    input.classList.add("input-wrong");
    feedback.textContent = message;

    if (rawGuess) {
      const norm = normalize(rawGuess);
      if (norm && !state.wrongGuesses.some((g) => normalize(g) === norm)) {
        state.wrongGuesses.push(rawGuess);
        const chip = document.createElement("span");
        chip.className = "wrong-chip";
        chip.textContent = `✕ ${rawGuess}`;
        $("wrong-guesses").appendChild(chip);
      }
    }

    input.value = "";
    input.focus();
  }

  // ─── Submit Answer ───
  function submitAnswer(timedOut = false) {
    if (state.isSubmitting) return;

    const prompt = state.todaysPrompts[state.currentQuestion];
    const input = $("answer-input");
    const userAnswer = input.value.trim();

    if (!timedOut) {
      if (!userAnswer) {
        rejectGuess("TYPE AN ANSWER FIRST", "");
        return;
      }

      const match = matchAnswer(userAnswer, prompt);
      if (!match) {
        const norm = normalize(userAnswer);
        const alreadyTried = norm && state.wrongGuesses.some((g) => normalize(g) === norm);
        rejectGuess(
          alreadyTried
            ? `ALREADY TRIED "${userAnswer.toUpperCase()}"`
            : `NOT RECOGNIZED — KEEP TRYING`,
          userAnswer
        );
        return;
      }

      finalizeQuestion(prompt, userAnswer, match, false);
      return;
    }

    const buzzerMatch = userAnswer ? matchAnswer(userAnswer, prompt) : null;
    finalizeQuestion(prompt, userAnswer, buzzerMatch, true);
  }

  function getPromptInsights(prompt) {
    const sorted = [...prompt.answers].sort((a, b) => a.rarity - b.rarity);
    const obvious = sorted[0] ? formatDisplayName(sorted[0].names[0]) : "";
    const deep = sorted.length > 1 ? formatDisplayName(sorted[sorted.length - 1].names[0]) : "";
    const mid = sorted.length > 2 ? formatDisplayName(sorted[Math.floor(sorted.length / 2)].names[0]) : "";
    return {
      obvious,
      deep,
      samples: [...new Set([obvious, mid, deep].filter(Boolean))],
    };
  }

  function finalizeQuestion(prompt, userAnswer, match, timedOut) {
    if (state.isSubmitting) return;
    state.isSubmitting = true;
    clearInterval(state.timerInterval);

    $("answer-input").disabled = true;
    $("btn-submit").disabled = true;

    const rarity = match ? match.answer.rarity : 0;
    const tier = TIER_DATA[rarity];
    const lastTried = userAnswer || state.wrongGuesses[state.wrongGuesses.length - 1] || "";

    if (rarity > 0) retroAudio.success(rarity);
    else retroAudio.miss();

    state.results.push({
      answer: lastTried || "—",
      matchedName: match ? match.matchedName : null,
      rarity,
      dist: tier.dist,
      tierKey: tier.key,
      question: prompt.question,
      insights: getPromptInsights(prompt),
      attempts: state.wrongGuesses.length + (rarity > 0 ? 1 : 0),
    });
    state.totalDist += tier.dist;
    if (state.results.length >= QUESTIONS_PER_DAY) {
      state.completed = true;
      recordStreakForToday();
    }

    saveProgress();
    updateTitleButton();
    updateDistanceUI(false);

    playCityTraversal(
      prompt.category,
      rarity,
      tier,
      () => populateResultScreen(prompt, lastTried, rarity, tier, match, timedOut),
      () => animateResultMetrics(tier)
    );
  }

  // ─── Result Screen ───
  function populateResultScreen(prompt, userAnswer, rarity, tier, match, timedOut) {
    showScreen("result");

    $("result-answer").textContent = userAnswer || "NO ANSWER";

    const matchedEl = $("result-matched");
    if (match && rarity > 0) {
      const canonical = formatDisplayName(match.matchedName);
      const sameText = normalize(userAnswer) === normalize(match.matchedName);
      if (!sameText || match.distance > 0) {
        matchedEl.style.display = "inline-block";
        matchedEl.textContent =
          match.distance > 0
            ? `TYPO MATCHED: ${canonical.toUpperCase()}`
            : `ALIAS MATCHED: ${canonical.toUpperCase()}`;
      } else {
        matchedEl.style.display = "none";
      }
    } else {
      matchedEl.style.display = "none";
    }

    const missedLabel = $("result-missed-label");
    const examplesEl = $("result-examples");
    if (rarity === 0) {
      missedLabel.style.display = "block";
      missedLabel.textContent = timedOut
        ? state.wrongGuesses.length > 0
          ? `TIME EXPIRED AFTER ${state.wrongGuesses.length} ${state.wrongGuesses.length === 1 ? "ATTEMPT" : "ATTEMPTS"}`
          : "TIME EXPIRED"
        : "NOT RECOGNIZED";
      const { samples } = getPromptInsights(prompt);
      if (samples.length > 0) {
        examplesEl.style.display = "block";
        examplesEl.textContent = `EXAMPLES: ${samples.join(" • ").toUpperCase()}`;
      } else {
        examplesEl.style.display = "none";
      }
    } else {
      missedLabel.style.display = "none";
      examplesEl.style.display = "none";
    }

    const tierEl = $("result-tier");
    tierEl.textContent = `${tier.shape} ${tier.name}`;
    tierEl.className = `result-tier-banner ${tier.key}`;

    $("result-crowd-stat").textContent = tier.crowd;
    $("result-depth").textContent = rarity > 0 ? "+0m" : "0m";

    const bar = $("depth-bar");
    bar.className = `depth-bar ${tier.key}`;
    bar.style.width = "0%";

    const isLastQuestion = state.currentQuestion >= QUESTIONS_PER_DAY - 1;
    $("btn-next").textContent = isLastQuestion ? "SEE THE CATCH" : "NEXT PROMPT";
  }

  function animateResultMetrics(tier) {
    const bar = $("depth-bar");
    const depthEl = $("result-depth");

    requestAnimationFrame(() => {
      bar.style.width = `${(tier.dist / 1000) * 100}%`;
    });

    if (tier.dist <= 0) {
      depthEl.textContent = "0m";
      return;
    }

    const start = performance.now();
    const dur = state.prefs.motion ? 450 : 60;
    function tick(now) {
      const p = Math.min(1, (now - start) / dur);
      const val = Math.round(tier.dist * (1 - Math.pow(1 - p, 3)));
      depthEl.textContent = `+${val}m`;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  // ─── Next Question ───
  function nextQuestion() {
    if (state.isTraversing) {
      if (!screens.result.classList.contains("active")) return;
      stopWarpOverlay();
    }
    state.currentQuestion++;
    if (state.currentQuestion >= QUESTIONS_PER_DAY) {
      showDailySummary();
    } else {
      showQuestion();
    }
  }

  // ─── Daily Summary ("THE CATCH") ───
  function showDailySummary() {
    showScreen("dailySummary");
    retroAudio.runComplete();
    updateDistanceUI(false);
    updateTitleButton();

    const rank = DAILY_RANKS.find((r) => state.totalDist <= r.max);
    const rankEl = $("daily-rank");
    rankEl.textContent = rank.name;
    rankEl.className = `daily-rank ${rank.key}`;

    $("daily-total-dist").textContent = `${state.totalDist.toLocaleString()}m / ${MAX_DAILY_DIST.toLocaleString()}m`;

    const list = $("summary-list");
    list.innerHTML = "";
    state.results.forEach((r, i) => {
      const tier = TIER_DATA[r.rarity];
      const item = document.createElement("div");
      item.className = "summary-item";
      const displayAns = r.rarity > 0 ? formatDisplayName(r.matchedName || r.answer) : (r.answer || "—");
      const hasCut = r.insights && r.insights.obvious && r.insights.deep;
      item.innerHTML = `
        <span class="s-num">${i + 1}</span>
        <span class="s-shape ${r.tierKey}">${tier.shape}</span>
        <span class="s-body">
          <span class="s-answer ${r.rarity === 0 ? "missed" : ""}">${escapeHtml(displayAns)}</span>
          <span class="s-q">${escapeHtml(r.question || "")}</span>
          ${
            hasCut
              ? `<span class="s-cut"><span class="cut-common">Common: ${escapeHtml(r.insights.obvious)}</span><span class="cut-rare">One in a Multiverse: ${escapeHtml(r.insights.deep)}</span></span>`
              : ""
          }
        </span>
        <span class="s-depth">${r.rarity > 0 ? "+" + r.dist + "m" : "0m"}</span>
      `;
      list.appendChild(item);
    });

    generateShareCard(rank);
  }

  // ─── Share Card ───
  function generateShareCard(rank) {
    const dayNum = getDayNumber() + 1;
    const dots = state.results.map((r) => TIER_DATA[r.rarity].emoji).join("");
    let card = `HERO RUN #${dayNum}\n`;
    card += `City Run: ${state.totalDist.toLocaleString()}m / ${MAX_DAILY_DIST.toLocaleString()}m\n`;
    card += `Rank: ${rank.name} | Streak: ${state.streak.count}\n\n`;
    card += `${dots}\n`;
    card += SHARE_URL;
    $("share-card").textContent = card;
  }

  function copyShareCard() {
    const text = $("share-card").textContent;
    const markCopied = () => {
      const btn = $("btn-share");
      btn.textContent = "COPIED!";
      setTimeout(() => {
        btn.textContent = "COPY SCORECARD";
      }, 2000);
    };

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(fallbackCopy);
    } else {
      fallbackCopy();
    }

    function fallbackCopy() {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      markCopied();
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ─── Boot ───
  document.addEventListener("DOMContentLoaded", init);
})();
