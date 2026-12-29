(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const ui = {
    level: document.getElementById("level-value"),
    timer: document.getElementById("timer-value"),
    hpPips: document.getElementById("hp-pips"),
    alignment: document.getElementById("alignment-value"),
    score: document.getElementById("score-value"),
    combo: document.getElementById("combo-value"),
    stability: document.getElementById("stability-fill"),
    pulse: document.getElementById("pulse-fill"),
    overlay: document.getElementById("overlay"),
    overlayTitle: document.getElementById("overlay-title"),
    overlaySubtitle: document.getElementById("overlay-subtitle"),
    instructionsPanel: document.getElementById("instructions-panel"),
    levelSelect: document.getElementById("level-select"),
    startBtn: document.getElementById("start-btn"),
    secondaryBtn: document.getElementById("secondary-btn"),
    menuBtn: document.getElementById("menu-btn"),
    instructionsBtn: document.getElementById("instructions-btn"),
  };

  const CENTER = { x: canvas.width / 2, y: canvas.height / 2 };
  const CORE_RADIUS = 44;
  const TAU = Math.PI * 2;

  let audioCtx = null;
  let lastRotateSfx = 0;

  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = "sine", gainVal = 0.08, endFreq = null) {
    const ac = getAudioCtx();
    if (!ac) return;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  const sfx = {
    rotate() {
      const now = performance.now();
      if (now - lastRotateSfx < 120) return;
      lastRotateSfx = now;
      playTone(320, 0.045, "triangle", 0.04, 240);
    },
    align() {
      playTone(523.25, 0.16, "sine", 0.09);
      setTimeout(() => playTone(783.99, 0.24, "sine", 0.09), 90);
    },
    eruption() {
      playTone(110, 0.28, "sawtooth", 0.07, 45);
    },
    damage() {
      playTone(210, 0.22, "square", 0.09, 65);
    },
    victory() {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
        setTimeout(() => playTone(f, 0.22, "triangle", 0.09), i * 110);
      });
    },
  };

  const RING_CONFIGS = [
    {
      name: "Solar Brass",
      radius: 115,
      thickness: 14,
      gateWidth: 0.78,
      speed: 3.1,
      autoSpeed: 0.22,
      crustColor: "#3a291a",
      trimColor: "#f5c16c",
      inactiveTrim: "#9d763c",
      glowColor: "rgba(245, 193, 108, 0.45)",
      notchCount: 12,
    },
    {
      name: "Basalt Copper",
      radius: 195,
      thickness: 18,
      gateWidth: 0.68,
      speed: 2.5,
      autoSpeed: -0.16,
      crustColor: "#261e20",
      trimColor: "#e07a47",
      inactiveTrim: "#8b4b2e",
      glowColor: "rgba(224, 122, 71, 0.42)",
      notchCount: 18,
    },
    {
      name: "Obsidian Magma",
      radius: 275,
      thickness: 22,
      gateWidth: 0.6,
      speed: 2.0,
      autoSpeed: 0.11,
      crustColor: "#17131a",
      trimColor: "#ff5a2f",
      inactiveTrim: "#8f321e",
      glowColor: "rgba(255, 90, 47, 0.42)",
      notchCount: 24,
    },
  ];

  const LEVEL_INFO = [
    {
      level: 1,
      label: "Tutorial",
      bearingDeg: 60,
      objective: "Align all 3 gates to 60° (No hazards)",
      timeLimit: 60,
      tolerance: 0.24,
      ringSpeedMult: 0.7,
      warnDur: 1.7,
      activeDur: 1.1,
      cooldown: [4.0, 6.0],
      ventOrbitSpeed: 0,
      halfCone: 0.5,
      spotlightSpeed: 0.28,
    },
    {
      level: 2,
      label: "Spotlight",
      bearingDeg: 150,
      objective: "Align to 150° inside the rotating spotlight",
      timeLimit: 50,
      tolerance: 0.2,
      ringSpeedMult: 1.0,
      warnDur: 1.7,
      activeDur: 1.1,
      cooldown: [4.0, 6.0],
      ventOrbitSpeed: 0,
      halfCone: 0.48,
      spotlightSpeed: 0.3,
    },
    {
      level: 3,
      label: "Pillars",
      bearingDeg: 225,
      objective: "Navigate pillars & align to 225°",
      timeLimit: 42,
      tolerance: 0.16,
      ringSpeedMult: 1.25,
      warnDur: 1.35,
      activeDur: 1.2,
      cooldown: [2.8, 3.8],
      ventOrbitSpeed: 0,
      halfCone: 0.42,
      spotlightSpeed: 0.38,
    },
    {
      level: 4,
      label: "Orbiting",
      bearingDeg: 315,
      objective: "Dodge orbiting vents & align to 315°",
      timeLimit: 35,
      tolerance: 0.13,
      ringSpeedMult: 1.5,
      warnDur: 1.05,
      activeDur: 1.3,
      cooldown: [2.0, 2.6],
      ventOrbitSpeed: 0.36,
      halfCone: 0.36,
      spotlightSpeed: 0.46,
    },
    {
      level: 5,
      label: "Final",
      bearingDeg: 105,
      objective: "Final Trial: Align to 105° before dawn",
      timeLimit: 28,
      tolerance: 0.1,
      ringSpeedMult: 1.75,
      warnDur: 0.85,
      activeDur: 1.4,
      cooldown: [1.6, 2.1],
      ventOrbitSpeed: 0.48,
      halfCone: 0.32,
      spotlightSpeed: 0.52,
    },
  ];

  function getLevelConfig(level = state.level) {
    return LEVEL_INFO[Math.max(0, Math.min(LEVEL_INFO.length - 1, level - 1))];
  }

  const STORAGE_KEY = "magma_astrolabe_progress";

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { unlockedLevel: 1, completedLevels: [] };
      const parsed = JSON.parse(raw);
      return {
        unlockedLevel: Math.max(1, Math.min(5, Number(parsed.unlockedLevel) || 1)),
        completedLevels: Array.isArray(parsed.completedLevels) ? parsed.completedLevels : [],
      };
    } catch {
      return { unlockedLevel: 1, completedLevels: [] };
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          unlockedLevel: state.unlockedLevel,
          completedLevels: state.completedLevels,
        })
      );
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  const initialProgress = loadProgress();

  const state = {
    mode: "title", // "title" | "playing" | "paused" | "gameover"
    score: 0,
    combo: 1,
    stability: 100,
    pulseCharge: 0,
    activeRing: 0,
    dragRing: null,
    dragOffset: 0,
    ringsAligned: false,
    targetBearing: Math.PI / 3,
    puzzlesSolved: 0,
    level: 1,
    selectedLevel: 1,
    unlockedLevel: initialProgress.unlockedLevel,
    completedLevels: initialProgress.completedLevels,
    solveFlash: 0,
    timeLeft: 45,
    spotlightAngle: 0,
    vents: [],
    pillars: [],
    player: {
      x: CENTER.x,
      y: CENTER.y + 150,
      vx: 0,
      vy: 0,
      radius: 14,
      speed: 260,
      angle: -Math.PI / 2,
      hp: 3,
      maxHp: 3,
      invulnTimer: 0,
    },
    rings: [],
    projectiles: [],
    particles: [],
    pulseWave: null,
    spawnTimer: 0,
    elapsed: 0,
    keys: new Set(),
    lastTime: 0,
  };

  function normalizeAngle(angle) {
    return ((angle % TAU) + TAU) % TAU;
  }

  function angleDiff(a, b) {
    const d = normalizeAngle(a - b);
    return d > Math.PI ? d - TAU : d;
  }

  function checkStarTriangulation() {
    const { tolerance } = getLevelConfig();
    const target = state.targetBearing;
    const ringMatches = state.rings.map(
      (ring) => Math.abs(angleDiff(ring.angle, target)) <= tolerance
    );
    const alignedCount = ringMatches.filter(Boolean).length;
    return {
      alignedCount,
      triangulated: alignedCount === state.rings.length,
    };
  }

  function pickNextTargetBearing() {
    const info = LEVEL_INFO[state.level - 1] || LEVEL_INFO[0];
    state.targetBearing = (info.bearingDeg * Math.PI) / 180;
  }

  function createVents() {
    const vents = [];
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * TAU + Math.PI / 6;
      const r = 312;
      vents.push({
        x: CENTER.x + Math.cos(a) * r,
        y: CENTER.y + Math.sin(a) * r,
        baseAngle: a,
        orbitRadius: r,
        orbitDir: i % 2 === 0 ? 1 : -1,
        radius: 24,
        status: "inactive", // "inactive" | "warning" | "active"
        timer: 2.0 + i * 1.1,
        hasHitPlayer: false,
      });
    }
    return vents;
  }

  function createPillars() {
    const pillars = [];
    for (let i = 0; i < 4; i += 1) {
      const a = (i / 4) * TAU + Math.PI / 4;
      const r = 235;
      pillars.push({
        x: CENTER.x + Math.cos(a) * r,
        y: CENTER.y + Math.sin(a) * r,
        radius: 18,
      });
    }
    return pillars;
  }

  function createRings() {
    return RING_CONFIGS.map((cfg, index) => ({
      ...cfg,
      angle: index * 1.1,
    }));
  }

  function resetGame(startLevel = state.selectedLevel || 1) {
    state.score = 0;
    state.combo = 1;
    state.stability = 100;
    state.pulseCharge = 0;
    state.activeRing = 0;
    state.ringsAligned = false;
    state.puzzlesSolved = startLevel - 1;
    state.level = startLevel;
    state.solveFlash = 0;
    state.timeLeft = getLevelConfig(startLevel).timeLimit;
    pickNextTargetBearing();
    state.player.x = CENTER.x;
    state.player.y = CENTER.y + 150;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.angle = -Math.PI / 2;
    state.player.hp = state.player.maxHp;
    state.player.invulnTimer = 0;
    state.rings = createRings();
    state.vents = createVents();
    state.pillars = createPillars();
    state.projectiles = [];
    state.particles = [];
    state.pulseWave = null;
    state.spawnTimer = 0.6;
    state.elapsed = 0;
    updateHud();
  }

  function updateHud() {
    ui.level.textContent = String(state.level);
    ui.timer.textContent = `${state.timeLeft.toFixed(1)}s`;
    ui.timer.classList.toggle("urgent", state.timeLeft <= 10);

    const { alignedCount, triangulated } = checkStarTriangulation();
    ui.alignment.textContent = triangulated ? "ALIGNED!" : `${alignedCount}/3`;
    ui.alignment.classList.toggle("aligned", triangulated);

    ui.hpPips.innerHTML = "";
    for (let i = 0; i < state.player.maxHp; i += 1) {
      const pip = document.createElement("span");
      pip.className = `hp-pip${i < state.player.hp ? "" : " lost"}`;
      ui.hpPips.appendChild(pip);
    }

    ui.score.textContent = String(state.score);
    ui.combo.textContent = `x${state.combo}`;
    ui.stability.style.width = `${Math.max(0, state.stability)}%`;
    ui.pulse.style.width = `${Math.min(100, state.pulseCharge)}%`;
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU;
      const speed = 40 + Math.random() * 140;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.35,
        maxLife: 0.7,
        radius: 2 + Math.random() * 3,
        color,
      });
    }
  }

  function spawnProjectile() {
    const angle = Math.random() * TAU;
    const distance = 390;
    const isEmber = Math.random() < 0.58;
    const speed = (78 + Math.min(90, state.elapsed * 1.6)) * (isEmber ? 1 : 0.92);

    state.projectiles.push({
      type: isEmber ? "ember" : "shard",
      angle,
      distance,
      speed,
      radius: isEmber ? 9 : 10,
      passedRings: new Set(),
    });
  }

  function triggerPulse() {
    if (state.pulseCharge < 100 || state.mode !== "playing") return;
    state.pulseCharge = 0;
    state.pulseWave = { radius: CORE_RADIUS, maxRadius: 380, alpha: 1 };

    let cleared = 0;
    state.projectiles = state.projectiles.filter((proj) => {
      if (proj.type === "shard") {
        const px = CENTER.x + Math.cos(proj.angle) * proj.distance;
        const py = CENTER.y + Math.sin(proj.angle) * proj.distance;
        spawnParticles(px, py, "#4de2ff", 10);
        cleared += 1;
        return false;
      }
      return true;
    });

    if (cleared > 0) {
      state.score += cleared * 25;
    }
    updateHud();
  }

  function handleRingCollision(proj, ringIndex) {
    const ring = state.rings[ringIndex];
    const inGate = Math.abs(angleDiff(proj.angle, ring.angle)) <= ring.gateWidth * 0.5;
    const px = CENTER.x + Math.cos(proj.angle) * proj.distance;
    const py = CENTER.y + Math.sin(proj.angle) * proj.distance;

    if (inGate) {
      proj.passedRings.add(ringIndex);
      return true; // keep traveling inward
    }

    // Blocked by solid brass arc
    if (proj.type === "shard") {
      state.score += 15 * state.combo;
      state.pulseCharge = Math.min(100, state.pulseCharge + 10);
      spawnParticles(px, py, "#b967ff", 10);
    } else {
      state.combo = 1;
      spawnParticles(px, py, "#ffbe4d", 8);
    }
    updateHud();
    return false;
  }

  function handleCoreImpact(proj) {
    const px = CENTER.x + Math.cos(proj.angle) * CORE_RADIUS;
    const py = CENTER.y + Math.sin(proj.angle) * CORE_RADIUS;

    if (proj.type === "ember") {
      state.score += 30 * state.combo;
      state.combo = Math.min(8, state.combo + 1);
      state.stability = Math.min(100, state.stability + 4);
      state.pulseCharge = Math.min(100, state.pulseCharge + 18);
      spawnParticles(px, py, "#ffbe4d", 14);
    } else {
      state.combo = 1;
      state.stability = Math.max(0, state.stability - 20);
      spawnParticles(px, py, "#ff3b30", 18);
      if (state.stability <= 0) {
        endGame();
      }
    }
    updateHud();
  }

  function update(dt) {
    if (state.mode !== "playing") return;

    state.elapsed += dt;

    // Smooth player movement (WASD + Arrow keys) clamped to screen boundaries
    let moveX = 0;
    let moveY = 0;
    if (state.keys.has("KeyA") || state.keys.has("ArrowLeft")) moveX -= 1;
    if (state.keys.has("KeyD") || state.keys.has("ArrowRight")) moveX += 1;
    if (state.keys.has("KeyW") || state.keys.has("ArrowUp")) moveY -= 1;
    if (state.keys.has("KeyS") || state.keys.has("ArrowDown")) moveY += 1;

    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const p = state.player;
    const accel = 14;
    p.vx += (moveX * p.speed - p.vx) * Math.min(1, accel * dt);
    p.vy += (moveY * p.speed - p.vy) * Math.min(1, accel * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Keep player within screen boundaries
    p.x = Math.max(p.radius, Math.min(canvas.width - p.radius, p.x));
    p.y = Math.max(p.radius, Math.min(canvas.height - p.radius, p.y));

    // Level 3+ basalt pillar obstacles
    if (state.level >= 3) {
      for (const pillar of state.pillars) {
        const dx = p.x - pillar.x;
        const dy = p.y - pillar.y;
        const dist = Math.hypot(dx, dy);
        const minDist = p.radius + pillar.radius;
        if (dist > 0 && dist < minDist) {
          const push = minDist - dist;
          p.x += (dx / dist) * push;
          p.y += (dy / dist) * push;
        }
      }
    }

    if (Math.hypot(p.vx, p.vy) > 10) {
      p.angle = Math.atan2(p.vy, p.vx);
    }

    // Independent ambient rotation for all three rings
    const { ringSpeedMult, spotlightSpeed, warnDur, activeDur, cooldown, ventOrbitSpeed } =
      getLevelConfig();
    for (let i = 0; i < state.rings.length; i += 1) {
      if (state.dragRing === i) continue;
      state.rings[i].angle = normalizeAngle(
        state.rings[i].angle + state.rings[i].autoSpeed * ringSpeedMult * dt
      );
    }

    // Rotate active ring with Q / E
    const ring = state.rings[state.activeRing];
    let dir = 0;
    if (state.keys.has("KeyQ")) dir -= 1;
    if (state.keys.has("KeyE")) dir += 1;
    if (dir !== 0) {
      ring.angle = normalizeAngle(ring.angle + dir * ring.speed * dt);
      sfx.rotate();
    }

    // Check star bearing triangulation alignment
    const { alignedCount, triangulated } = checkStarTriangulation();
    state.ringsAligned = triangulated;
    ui.alignment.textContent = triangulated ? "ALIGNED!" : `${alignedCount}/3`;
    ui.alignment.classList.toggle("aligned", triangulated);

    if (triangulated && state.solveFlash <= 0) {
      state.puzzlesSolved += 1;
      state.lastSolvePoints = 250 * state.combo;
      state.score += state.lastSolvePoints;
      state.combo = Math.min(8, state.combo + 1);
      state.stability = Math.min(100, state.stability + 15);
      state.pulseCharge = Math.min(100, state.pulseCharge + 35);
      state.solveFlash = 1.8;

      if (!state.completedLevels.includes(state.level)) {
        state.completedLevels.push(state.level);
      }

      if (state.level >= 5) {
        sfx.victory();
        saveProgress();
        updateHud();
        showVictoryScreen();
        return;
      }

      sfx.align();

      const completedLevel = state.level;
      state.level += 1;
      if (state.level > state.unlockedLevel) {
        state.unlockedLevel = Math.min(5, state.level);
      }
      saveProgress();
      renderLevelSelect();
      updateHud();
      showLevelCompleteScreen(completedLevel);
      return;
    }

    if (state.solveFlash > 0) {
      state.solveFlash = Math.max(0, state.solveFlash - dt);
    }

    if (state.player.invulnTimer > 0) {
      state.player.invulnTimer = Math.max(0, state.player.invulnTimer - dt);
    }

    // Countdown timer before dawn
    state.timeLeft = Math.max(0, state.timeLeft - dt);
    ui.timer.textContent = `${state.timeLeft.toFixed(1)}s`;
    ui.timer.classList.toggle("urgent", state.timeLeft <= 10);
    if (state.timeLeft <= 0) {
      endGame("Dawn Has Broken", "The sun rose before the astrolabe was aligned.");
      return;
    }

    // Rotate chamber spotlight cone
    state.spotlightAngle = normalizeAngle(state.spotlightAngle + spotlightSpeed * dt);

    // Update basalt vents (inactive -> warning -> active eruption); disabled in Level 1 tutorial
    if (state.level > 1) {
      state.vents.forEach((vent, idx) => {
        if (ventOrbitSpeed > 0) {
          vent.baseAngle = normalizeAngle(vent.baseAngle + vent.orbitDir * ventOrbitSpeed * dt);
          vent.x = CENTER.x + Math.cos(vent.baseAngle) * vent.orbitRadius;
          vent.y = CENTER.y + Math.sin(vent.baseAngle) * vent.orbitRadius;
        }
        vent.timer -= dt;
        if (vent.status === "inactive") {
          if (vent.timer <= 0) {
            vent.status = "warning";
            vent.timer = warnDur;
          }
        } else if (vent.status === "warning") {
          if (vent.timer <= 0) {
            vent.status = "active";
            vent.timer = activeDur;
            vent.hasHitPlayer = false;
            sfx.eruption();
            spawnParticles(vent.x, vent.y, "#ff5a1f", 16);
          }
        } else if (vent.status === "active") {
          const dist = Math.hypot(state.player.x - vent.x, state.player.y - vent.y);
          if (state.player.invulnTimer <= 0 && dist <= vent.radius + state.player.radius) {
            state.player.hp = Math.max(0, state.player.hp - 1);
            state.player.invulnTimer = 1.5;
            state.combo = 1;
            sfx.damage();
            spawnParticles(state.player.x, state.player.y, "#ff3b30", 16);
            updateHud();
            if (state.player.hp <= 0) {
              endGame();
            }
          }
          if (vent.timer <= 0) {
            vent.status = "inactive";
            vent.timer = idx % 2 === 0 ? cooldown[0] : cooldown[1];
          }
        }
      });
    }

    // Spawn projectiles
    state.spawnTimer -= dt;
    if (state.spawnTimer <= 0) {
      spawnProjectile();
      const interval = Math.max(0.42, 1.35 - state.elapsed * 0.012);
      state.spawnTimer = interval;
    }

    // Update projectiles
    const survivors = [];
    for (const proj of state.projectiles) {
      proj.distance -= proj.speed * dt;

      let alive = true;
      for (let i = state.rings.length - 1; i >= 0; i -= 1) {
        const ringRadius = state.rings[i].radius;
        const halfThick = state.rings[i].thickness * 0.5 + proj.radius * 0.5;
        if (!proj.passedRings.has(i) && Math.abs(proj.distance - ringRadius) <= halfThick) {
          alive = handleRingCollision(proj, i);
          break;
        }
      }

      if (!alive) continue;

      if (proj.distance <= CORE_RADIUS + proj.radius * 0.4) {
        handleCoreImpact(proj);
        continue;
      }

      survivors.push(proj);
    }
    state.projectiles = survivors;

    // Update pulse wave
    if (state.pulseWave) {
      state.pulseWave.radius += 520 * dt;
      state.pulseWave.alpha = Math.max(0, 1 - state.pulseWave.radius / state.pulseWave.maxRadius);
      if (state.pulseWave.radius >= state.pulseWave.maxRadius) {
        state.pulseWave = null;
      }
    }

    // Update particles
    state.particles = state.particles.filter((p) => {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      return p.life > 0;
    });
  }

  function drawBackground() {
    const t = state.lastTime * 0.001;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Deep subterranean cavern gradient
    const cavernGrad = ctx.createRadialGradient(
      CENTER.x,
      CENTER.y,
      60,
      CENTER.x,
      CENTER.y,
      460
    );
    cavernGrad.addColorStop(0, "#24110f");
    cavernGrad.addColorStop(0.55, "#150b0c");
    cavernGrad.addColorStop(1, "#090507");
    ctx.fillStyle = cavernGrad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Glowing molten lava channels snaking through the cavern floor
    ctx.save();
    const lavaPulse = 0.72 + Math.sin(t * 2.1) * 0.18;
    const lavaChannels = [
      [
        [40, 120],
        [170, 210],
        [285, 290],
        [345, 355],
      ],
      [
        [760, 150],
        [635, 230],
        [520, 300],
        [450, 360],
      ],
      [
        [90, 700],
        [210, 610],
        [305, 515],
        [360, 445],
      ],
      [
        [720, 690],
        [600, 595],
        [505, 505],
        [445, 445],
      ],
    ];

    for (const pts of lavaChannels) {
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      // Outer magma glow
      ctx.strokeStyle = `rgba(255, 78, 20, ${0.22 * lavaPulse})`;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i += 1) {
        ctx.lineTo(pts[i][0], pts[i][1]);
      }
      ctx.stroke();

      // Bright molten core
      ctx.strokeStyle = `rgba(255, 168, 56, ${0.72 * lavaPulse})`;
      ctx.lineWidth = 4;
      ctx.stroke();
    }
    ctx.restore();

    // Basalt cavern ledges & angular rock surfaces framing the arena
    ctx.save();
    const basaltLedges = [
      [
        [0, 0],
        [210, 0],
        [165, 68],
        [82, 108],
        [0, 175],
      ],
      [
        [800, 0],
        [585, 0],
        [630, 72],
        [715, 118],
        [800, 185],
      ],
      [
        [0, 800],
        [0, 610],
        [75, 675],
        [155, 730],
        [220, 800],
      ],
      [
        [800, 800],
        [575, 800],
        [645, 728],
        [725, 670],
        [800, 600],
      ],
    ];

    for (const poly of basaltLedges) {
      ctx.fillStyle = "#181417";
      ctx.strokeStyle = "#33282b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(poly[0][0], poly[0][1]);
      for (let i = 1; i < poly.length; i += 1) {
        ctx.lineTo(poly[i][0], poly[i][1]);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();

    // Central astrolabe engraved stone & brass base plate
    ctx.save();
    ctx.strokeStyle = "rgba(184, 137, 68, 0.14)";
    ctx.lineWidth = 1.5;
    for (let r = 80; r <= 350; r += 68) {
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, r, 0, TAU);
      ctx.stroke();
    }

    // Degree ticks around the outer astrolabe dial
    for (let i = 0; i < 72; i += 1) {
      const a = (i / 72) * TAU;
      const inner = i % 6 === 0 ? 326 : 336;
      const outer = 346;
      ctx.strokeStyle = i % 6 === 0 ? "rgba(255, 190, 77, 0.32)" : "rgba(184, 137, 68, 0.15)";
      ctx.lineWidth = i % 6 === 0 ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(CENTER.x + Math.cos(a) * inner, CENTER.y + Math.sin(a) * inner);
      ctx.lineTo(CENTER.x + Math.cos(a) * outer, CENTER.y + Math.sin(a) * outer);
      ctx.stroke();
    }

    // Cardinal celestial spokes
    ctx.strokeStyle = "rgba(184, 137, 68, 0.1)";
    ctx.lineWidth = 1;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      ctx.beginPath();
      ctx.moveTo(CENTER.x + Math.cos(a) * CORE_RADIUS, CENTER.y + Math.sin(a) * CORE_RADIUS);
      ctx.lineTo(CENTER.x + Math.cos(a) * 346, CENTER.y + Math.sin(a) * 346);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawVents() {
    const t = state.lastTime * 0.001;
    for (const vent of state.vents) {
      ctx.save();
      // Basalt crater rim
      ctx.fillStyle = "#161114";
      ctx.strokeStyle = "#3a2d30";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(vent.x, vent.y, vent.radius, 0, TAU);
      ctx.fill();
      ctx.stroke();

      if (vent.status === "inactive") {
        ctx.fillStyle = "rgba(255, 90, 31, 0.18)";
        ctx.beginPath();
        ctx.arc(vent.x, vent.y, vent.radius * 0.45, 0, TAU);
        ctx.fill();
      } else if (vent.status === "warning") {
        const pulse = 0.5 + 0.5 * Math.sin(t * 16);
        const progress = 1 - vent.timer / 1.6;
        // Expanding telegraph ring
        ctx.strokeStyle = `rgba(255, 190, 77, ${0.45 + pulse * 0.45})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(vent.x, vent.y, vent.radius * (0.4 + progress * 0.6), 0, TAU);
        ctx.stroke();

        // Warning glow inside crater
        ctx.fillStyle = `rgba(255, 110, 30, ${0.35 + pulse * 0.4})`;
        ctx.beginPath();
        ctx.arc(vent.x, vent.y, vent.radius * 0.65, 0, TAU);
        ctx.fill();
      } else if (vent.status === "active") {
        const glow = ctx.createRadialGradient(
          vent.x,
          vent.y,
          4,
          vent.x,
          vent.y,
          vent.radius * 1.4
        );
        glow.addColorStop(0, "#fff3b0");
        glow.addColorStop(0.5, "#ff5a1f");
        glow.addColorStop(1, "rgba(255, 50, 10, 0)");
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(vent.x, vent.y, vent.radius * 1.4, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawCore() {
    const t = state.lastTime * 0.001;
    const pulse = 1 + Math.sin(t * 3.2) * 0.05;

    const glow = ctx.createRadialGradient(
      CENTER.x,
      CENTER.y,
      8,
      CENTER.x,
      CENTER.y,
      CORE_RADIUS * 2.1 * pulse
    );
    glow.addColorStop(0, "#fff5c2");
    glow.addColorStop(0.42, "#ff7b29");
    glow.addColorStop(1, "rgba(255, 60, 20, 0)");

    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, CORE_RADIUS * 2.1 * pulse, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#ff5a1f";
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, CORE_RADIUS, 0, TAU);
    ctx.fill();

    // Brass astrolabe core bezel
    ctx.strokeStyle = "#ffd17a";
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // Rotating inner astrolabe reticle
    ctx.save();
    ctx.translate(CENTER.x, CENTER.y);
    ctx.rotate(t * 0.5);
    ctx.strokeStyle = "rgba(255, 240, 190, 0.55)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, CORE_RADIUS * 0.58, 0, TAU);
    ctx.moveTo(-CORE_RADIUS * 0.72, 0);
    ctx.lineTo(CORE_RADIUS * 0.72, 0);
    ctx.moveTo(0, -CORE_RADIUS * 0.72);
    ctx.lineTo(0, CORE_RADIUS * 0.72);
    ctx.stroke();
    ctx.restore();
  }

  function drawRings() {
    state.rings.forEach((ring, index) => {
      const isActive = index === state.activeRing;
      const start = ring.angle + ring.gateWidth * 0.5;
      const end = ring.angle + TAU - ring.gateWidth * 0.5;

      ctx.save();
      ctx.lineCap = "round";

      // Basalt-crust outer body
      ctx.lineWidth = ring.thickness;
      ctx.strokeStyle = ring.crustColor;
      if (isActive) {
        ctx.shadowColor = ring.glowColor;
        ctx.shadowBlur = 16;
      }
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, ring.radius, start, end);
      ctx.stroke();

      // Distinct metallic/magma inner trim
      ctx.shadowBlur = 0;
      ctx.lineWidth = Math.max(4, ring.thickness * 0.36);
      ctx.strokeStyle = isActive ? ring.trimColor : ring.inactiveTrim;
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, ring.radius, start, end);
      ctx.stroke();

      // Engraved basalt notches along the solid arc
      ctx.strokeStyle = isActive ? "rgba(255, 240, 210, 0.45)" : "rgba(255, 255, 255, 0.14)";
      ctx.lineWidth = 1.5;
      const arcSpan = TAU - ring.gateWidth;
      for (let i = 1; i < ring.notchCount; i += 1) {
        const a = start + (i / ring.notchCount) * arcSpan;
        const innerR = ring.radius - ring.thickness * 0.35;
        const outerR = ring.radius + ring.thickness * 0.35;
        ctx.beginPath();
        ctx.moveTo(CENTER.x + Math.cos(a) * innerR, CENTER.y + Math.sin(a) * innerR);
        ctx.lineTo(CENTER.x + Math.cos(a) * outerR, CENTER.y + Math.sin(a) * outerR);
        ctx.stroke();
      }

      // Gate marker & alignment guide
      if (isActive) {
        ctx.strokeStyle = "rgba(77, 226, 255, 0.35)";
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(CENTER.x + Math.cos(ring.angle) * CORE_RADIUS, CENTER.y + Math.sin(ring.angle) * CORE_RADIUS);
        ctx.lineTo(CENTER.x + Math.cos(ring.angle) * (ring.radius + 26), CENTER.y + Math.sin(ring.angle) * (ring.radius + 26));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.fillStyle = isActive ? "#4de2ff" : "rgba(255, 255, 255, 0.28)";
      const gx = CENTER.x + Math.cos(ring.angle) * ring.radius;
      const gy = CENTER.y + Math.sin(ring.angle) * ring.radius;
      ctx.beginPath();
      ctx.arc(gx, gy, isActive ? 5.5 : 3.2, 0, TAU);
      ctx.fill();
      ctx.restore();
    });

    // Visual feedback when all three gates are aligned
    if (state.ringsAligned) {
      const avgAngle = state.rings[0].angle;
      ctx.save();
      ctx.strokeStyle = "rgba(77, 226, 255, 0.75)";
      ctx.shadowColor = "#4de2ff";
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(CENTER.x + Math.cos(avgAngle) * CORE_RADIUS, CENTER.y + Math.sin(avgAngle) * CORE_RADIUS);
      ctx.lineTo(CENTER.x + Math.cos(avgAngle) * 320, CENTER.y + Math.sin(avgAngle) * 320);
      ctx.stroke();
      ctx.restore();
    }

    // Star bearing clues around the chamber
    const t = state.lastTime * 0.001;
    for (let i = 0; i < 12; i += 1) {
      const a = (i / 12) * TAU;
      const sx = CENTER.x + Math.cos(a) * 362;
      const sy = CENTER.y + Math.sin(a) * 362;
      const isTarget = Math.abs(angleDiff(a, state.targetBearing)) < 0.05;

      ctx.save();
      if (isTarget) {
        const pulse = 1 + Math.sin(t * 5) * 0.2;
        ctx.fillStyle = "#4de2ff";
        ctx.shadowColor = "#4de2ff";
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(sx, sy, 6.5 * pulse, 0, TAU);
        ctx.fill();

        // Target bearing guide ray
        ctx.strokeStyle = "rgba(77, 226, 255, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 6]);
        ctx.beginPath();
        ctx.moveTo(CENTER.x + Math.cos(a) * CORE_RADIUS, CENTER.y + Math.sin(a) * CORE_RADIUS);
        ctx.lineTo(sx, sy);
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.fillStyle = "rgba(255, 215, 140, 0.35)";
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }

    // Active ring & required star bearing alignment label
    const active = state.rings[state.activeRing];
    const deg = Math.round((normalizeAngle(state.targetBearing) * 180) / Math.PI);
    const { alignedCount } = checkStarTriangulation();

    ctx.save();
    ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
    ctx.fillStyle = "rgba(247, 239, 228, 0.85)";
    ctx.fillText(`ACTIVE: ${state.activeRing + 1} · ${active.name.toUpperCase()}`, 18, 28);
    ctx.fillStyle = "#4de2ff";
    ctx.fillText(`LVL ${state.level} · TARGET STAR: ${deg}° (${alignedCount}/3 RINGS)`, 18, 48);

    const levelInfo = LEVEL_INFO[state.level - 1];
    if (levelInfo && state.mode === "playing") {
      ctx.fillStyle = "#ffbe4d";
      ctx.font = "600 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(`OBJECTIVE: ${levelInfo.objective}`, 18, 68);
    }

    // Player 3 HP gems in top-right corner
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(247, 239, 228, 0.85)";
    ctx.fillText("HP", canvas.width - 78, 28);
    for (let i = 0; i < state.player.maxHp; i += 1) {
      const gx = canvas.width - 58 + i * 20;
      const gy = 23;
      ctx.fillStyle = i < state.player.hp ? "#ff4d6d" : "rgba(255, 255, 255, 0.14)";
      ctx.beginPath();
      ctx.moveTo(gx, gy - 7);
      ctx.lineTo(gx + 6, gy);
      ctx.lineTo(gx, gy + 7);
      ctx.lineTo(gx - 6, gy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = state.timeLeft <= 10 ? "#ff4d6d" : "#ffbe4d";
    ctx.fillText(`DAWN IN: ${state.timeLeft.toFixed(1)}s`, canvas.width - 18, 48);
    ctx.textAlign = "left";

    // Level 1 Tutorial Chamber prompt
    if (state.level === 1 && state.mode === "playing") {
      ctx.fillStyle = "rgba(18, 12, 16, 0.82)";
      ctx.strokeStyle = "rgba(184, 137, 68, 0.55)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(CENTER.x - 310, canvas.height - 62, 620, 44, 8);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#ffbe4d";
      ctx.font = "700 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText("LEVEL 1 · TUTORIAL CHAMBER (VENTS INACTIVE)", CENTER.x, canvas.height - 43);
      ctx.fillStyle = "rgba(247, 239, 228, 0.9)";
      ctx.font = "500 12px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(
        "Move: WASD / Arrows  |  Select Ring: 1-3 or Click  |  Rotate: Q/E, Drag, or Scroll to align all 3 gates",
        CENTER.x,
        canvas.height - 26
      );
      ctx.textAlign = "left";
    }

    // Prominent success banner when puzzle is solved
    if (state.solveFlash > 0) {
      const alpha = Math.min(1, state.solveFlash * 1.4);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = "rgba(18, 12, 16, 0.88)";
      ctx.strokeStyle = "#4de2ff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(CENTER.x - 190, 68, 380, 56, 10);
      ctx.fill();
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "#4de2ff";
      ctx.font = "700 16px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText("STAR TRIANGULATION COMPLETE!", CENTER.x, 92);
      ctx.fillStyle = "#ffbe4d";
      ctx.font = "600 13px 'Segoe UI', system-ui, sans-serif";
      ctx.fillText(
        `PUZZLE #${state.puzzlesSolved} SOLVED · +${state.lastSolvePoints || 250} PTS`,
        CENTER.x,
        112
      );
    }
    ctx.restore();
  }

  function drawProjectiles() {
    for (const proj of state.projectiles) {
      const x = CENTER.x + Math.cos(proj.angle) * proj.distance;
      const y = CENTER.y + Math.sin(proj.angle) * proj.distance;

      ctx.save();
      if (proj.type === "ember") {
        ctx.fillStyle = "#ffbe4d";
        ctx.shadowColor = "#ff7b29";
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(x, y, proj.radius, 0, TAU);
        ctx.fill();
      } else {
        ctx.translate(x, y);
        ctx.rotate(proj.angle);
        ctx.fillStyle = "#6e2b62";
        ctx.strokeStyle = "#ff4d6d";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(proj.radius, 0);
        ctx.lineTo(-proj.radius * 0.8, proj.radius * 0.75);
        ctx.lineTo(-proj.radius * 0.4, 0);
        ctx.lineTo(-proj.radius * 0.8, -proj.radius * 0.75);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawEffects() {
    if (state.pulseWave) {
      ctx.save();
      ctx.strokeStyle = `rgba(77, 226, 255, ${state.pulseWave.alpha})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(CENTER.x, CENTER.y, state.pulseWave.radius, 0, TAU);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawPlayer() {
    const p = state.player;
    ctx.save();
    if (p.invulnTimer > 0 && Math.floor(p.invulnTimer * 12) % 2 === 0) {
      ctx.globalAlpha = 0.35;
    }
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    // Subtle ember aura
    ctx.fillStyle = "rgba(77, 226, 255, 0.16)";
    ctx.beginPath();
    ctx.arc(0, 0, p.radius * 1.45, 0, TAU);
    ctx.fill();

    // Brass & obsidian keeper body
    ctx.fillStyle = "#24191c";
    ctx.strokeStyle = "#f5c16c";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Directional visor / lantern
    ctx.fillStyle = "#4de2ff";
    ctx.beginPath();
    ctx.moveTo(p.radius + 4, 0);
    ctx.lineTo(p.radius - 5, -5);
    ctx.lineTo(p.radius - 5, 5);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  function drawSpotlightOverlay() {
    const { halfCone } = getLevelConfig();
    const startAngle = state.spotlightAngle - halfCone;
    const endAngle = state.spotlightAngle + halfCone;
    const reach = 580;

    // Darken surrounding chamber outside the rotating spotlight cone
    ctx.save();
    ctx.fillStyle = "rgba(4, 2, 5, 0.78)";
    ctx.beginPath();
    ctx.rect(0, 0, canvas.width, canvas.height);

    // Spotlight wedge cutout
    ctx.moveTo(CENTER.x, CENTER.y);
    ctx.arc(CENTER.x, CENTER.y, reach, startAngle, endAngle);
    ctx.closePath();

    // Small core visibility cutout so the magma core always glows
    ctx.moveTo(CENTER.x + CORE_RADIUS * 1.6, CENTER.y);
    ctx.arc(CENTER.x, CENTER.y, CORE_RADIUS * 1.6, 0, TAU);

    ctx.fill("evenodd");

    // Subtle illuminated beam tint inside the cone
    const beamGrad = ctx.createRadialGradient(CENTER.x, CENTER.y, CORE_RADIUS, CENTER.x, CENTER.y, reach);
    beamGrad.addColorStop(0, "rgba(255, 210, 140, 0.14)");
    beamGrad.addColorStop(0.6, "rgba(77, 226, 255, 0.06)");
    beamGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(CENTER.x, CENTER.y);
    ctx.arc(CENTER.x, CENTER.y, reach, startAngle, endAngle);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPillars() {
    if (state.level < 3) return;
    for (const pillar of state.pillars) {
      ctx.save();
      ctx.fillStyle = "#1a1518";
      ctx.strokeStyle = "#5c4238";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(pillar.x, pillar.y, pillar.radius, 0, TAU);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 106, 43, 0.25)";
      ctx.beginPath();
      ctx.arc(pillar.x, pillar.y, pillar.radius * 0.45, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }

  function render() {
    drawBackground();
    drawVents();
    drawPillars();
    drawRings();
    drawCore();
    drawProjectiles();
    drawPlayer();
    if (state.level >= 2) {
      drawSpotlightOverlay();
    }
    drawEffects();
  }

  function loop(timestamp) {
    const dt = Math.min(0.05, (timestamp - state.lastTime) / 1000 || 0);
    state.lastTime = timestamp;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  function renderLevelSelect() {
    ui.levelSelect.innerHTML = "";
    for (const info of LEVEL_INFO) {
      const btn = document.createElement("button");
      btn.type = "button";
      const unlocked = info.level <= state.unlockedLevel;
      const completed = state.completedLevels.includes(info.level);
      btn.className = `level-btn${info.level === state.selectedLevel ? " selected" : ""}${
        completed ? " completed" : ""
      }`;
      btn.disabled = !unlocked;
      btn.innerHTML = `<span>L${info.level}${completed ? " ✓" : ""}</span><span class="level-btn-sub">${
        unlocked ? info.label : "Locked"
      }</span>`;
      btn.addEventListener("click", () => {
        if (!unlocked) return;
        state.selectedLevel = info.level;
        renderLevelSelect();
      });
      ui.levelSelect.appendChild(btn);
    }
  }

  function showMainMenu() {
    state.mode = "title";
    ui.overlayTitle.textContent = "Magma Astrolabe";
    ui.overlaySubtitle.innerHTML =
      "Align the brass ring gates to channel <strong>Solar Embers</strong> into the core, and block <strong>Obsidian Shards</strong> with solid arcs.";
    ui.instructionsPanel.classList.add("hidden");
    ui.levelSelect.classList.remove("hidden");
    ui.startBtn.textContent = "Ignite Core";
    ui.startBtn.classList.remove("hidden");
    ui.secondaryBtn.classList.add("hidden");
    ui.menuBtn.classList.add("hidden");
    ui.instructionsBtn.classList.remove("hidden");
    renderLevelSelect();
    ui.overlay.classList.remove("hidden");
  }

  function showInstructions() {
    ui.overlayTitle.textContent = "Instructions";
    ui.overlaySubtitle.textContent = "Master the astrolabe and survive the volcanic chamber.";
    ui.instructionsPanel.classList.remove("hidden");
    ui.levelSelect.classList.add("hidden");
    ui.startBtn.classList.add("hidden");
    ui.secondaryBtn.classList.add("hidden");
    ui.instructionsBtn.classList.add("hidden");
    ui.menuBtn.classList.remove("hidden");
    ui.overlay.classList.remove("hidden");
  }

  function showLevelCompleteScreen(completedLevel) {
    state.mode = "levelcomplete";
    state.selectedLevel = Math.min(5, completedLevel + 1);
    ui.overlayTitle.textContent = `Level ${completedLevel} Complete!`;
    ui.overlaySubtitle.innerHTML = `Star Triangulation Solved (+${state.lastSolvePoints} pts)<br>Score: <strong>${state.score}</strong>`;
    ui.instructionsPanel.classList.add("hidden");
    ui.levelSelect.classList.add("hidden");
    ui.startBtn.textContent = `Next: Level ${state.level}`;
    ui.startBtn.classList.remove("hidden");
    ui.secondaryBtn.textContent = "Restart Level";
    ui.secondaryBtn.classList.remove("hidden");
    ui.menuBtn.classList.remove("hidden");
    ui.instructionsBtn.classList.add("hidden");
    ui.overlay.classList.remove("hidden");
  }

  function showVictoryScreen() {
    state.mode = "victory";
    state.selectedLevel = 1;
    ui.overlayTitle.textContent = "Dawn Averted!";
    ui.overlaySubtitle.innerHTML = `You conquered all 5 levels of the Magma Astrolabe!<br>Final Score: <strong>${state.score}</strong>`;
    ui.instructionsPanel.classList.add("hidden");
    ui.levelSelect.classList.remove("hidden");
    ui.startBtn.textContent = "Play Again";
    ui.startBtn.classList.remove("hidden");
    ui.secondaryBtn.classList.add("hidden");
    ui.menuBtn.classList.remove("hidden");
    ui.instructionsBtn.classList.add("hidden");
    renderLevelSelect();
    ui.overlay.classList.remove("hidden");
  }

  function startGame(level = state.selectedLevel) {
    resetGame(level);
    state.mode = "playing";
    ui.overlay.classList.add("hidden");
  }

  function togglePause() {
    if (state.mode === "playing") {
      state.mode = "paused";
      state.keys.clear();
      state.dragRing = null;
      ui.overlayTitle.textContent = "Paused";
      ui.overlaySubtitle.textContent = "The astrolabe rings are locked in place.";
      ui.instructionsPanel.classList.add("hidden");
      ui.levelSelect.classList.add("hidden");
      ui.startBtn.textContent = "Resume";
      ui.startBtn.classList.remove("hidden");
      ui.secondaryBtn.textContent = "Restart Level";
      ui.secondaryBtn.classList.remove("hidden");
      ui.menuBtn.classList.remove("hidden");
      ui.instructionsBtn.classList.add("hidden");
      ui.overlay.classList.remove("hidden");
    } else if (state.mode === "paused") {
      state.mode = "playing";
      ui.overlay.classList.add("hidden");
    }
  }

  function endGame(title = "Core Fractured", subtitle = "") {
    state.mode = "gameover";
    ui.overlayTitle.textContent = title;
    const detail = subtitle ? `${subtitle}<br>` : "";
    ui.overlaySubtitle.innerHTML = `${detail}Final Score: <strong>${state.score}</strong>`;
    ui.instructionsPanel.classList.add("hidden");
    ui.levelSelect.classList.remove("hidden");
    ui.startBtn.textContent = "Restart Level";
    ui.startBtn.classList.remove("hidden");
    ui.secondaryBtn.classList.add("hidden");
    ui.menuBtn.classList.remove("hidden");
    ui.instructionsBtn.classList.add("hidden");
    renderLevelSelect();
    ui.overlay.classList.remove("hidden");
  }

  window.addEventListener("keydown", (e) => {
    state.keys.add(e.code);

    if (e.code === "Digit1") {
      state.activeRing = 0;
    } else if (e.code === "Digit2") {
      state.activeRing = 1;
    } else if (e.code === "Digit3") {
      state.activeRing = 2;
    } else if (e.code === "Tab") {
      e.preventDefault();
      state.activeRing = (state.activeRing + 1) % state.rings.length;
    } else if (e.code === "Space") {
      e.preventDefault();
      triggerPulse();
    } else if (e.code === "KeyP" || e.code === "Escape") {
      togglePause();
    }
  });

  window.addEventListener("blur", () => {
    state.keys.clear();
    state.dragRing = null;
  });

  window.addEventListener("keyup", (e) => {
    state.keys.delete(e.code);
  });

  function getCanvasCoords(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (state.mode !== "playing") return;
    const pos = getCanvasCoords(e);
    const dx = pos.x - CENTER.x;
    const dy = pos.y - CENTER.y;
    const dist = Math.hypot(dx, dy);

    let closest = -1;
    let bestDiff = 36;
    state.rings.forEach((ring, i) => {
      const diff = Math.abs(dist - ring.radius);
      if (diff < bestDiff) {
        bestDiff = diff;
        closest = i;
      }
    });

    if (closest !== -1) {
      state.activeRing = closest;
      state.dragRing = closest;
      state.dragOffset = angleDiff(state.rings[closest].angle, Math.atan2(dy, dx));
      canvas.setPointerCapture(e.pointerId);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (state.dragRing === null || state.mode !== "playing") return;
    const pos = getCanvasCoords(e);
    const pointerAngle = Math.atan2(pos.y - CENTER.y, pos.x - CENTER.x);
    state.rings[state.dragRing].angle = normalizeAngle(pointerAngle + state.dragOffset);
    sfx.rotate();
  });

  function endDrag() {
    state.dragRing = null;
  }

  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);

  canvas.addEventListener(
    "wheel",
    (e) => {
      if (state.mode !== "playing") return;
      e.preventDefault();
      const ring = state.rings[state.activeRing];
      ring.angle = normalizeAngle(ring.angle + Math.sign(e.deltaY) * 0.14);
      sfx.rotate();
    },
    { passive: false }
  );

  ui.startBtn.addEventListener("click", () => {
    if (state.mode === "paused") {
      togglePause();
    } else if (state.mode === "levelcomplete") {
      startGame(state.level);
    } else if (state.mode === "gameover") {
      startGame(state.level);
    } else {
      startGame(state.selectedLevel);
    }
  });

  ui.secondaryBtn.addEventListener("click", () => {
    const restartTarget =
      state.mode === "levelcomplete" ? Math.max(1, state.level - 1) : state.level;
    startGame(restartTarget);
  });

  ui.menuBtn.addEventListener("click", () => {
    showMainMenu();
  });

  ui.instructionsBtn.addEventListener("click", () => {
    showInstructions();
  });

  showMainMenu();
  resetGame();
  requestAnimationFrame(loop);
})();
