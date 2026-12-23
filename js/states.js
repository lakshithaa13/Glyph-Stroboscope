(function (global) {
  "use strict";

  const GameState = {
    TITLE: "TITLE",
    LEVEL_SELECT: "LEVEL_SELECT",
    SETTINGS: "SETTINGS",
    INSTRUCTIONS: "INSTRUCTIONS",
    PLAYING: "PLAYING",
    PAUSED: "PAUSED",
    LEVEL_COMPLETE: "LEVEL_COMPLETE",
    GAME_OVER: "GAME_OVER",
  };

  class StateManager {
    constructor(config) {
      this.config = config;
      this.current = GameState.TITLE;
      this.currentLevelIndex = 0;
      this.unlockedLevelIndex = 0;
      this.elapsedTime = 0;
      this.levelTime = 0;
      this.transitionAlpha = 0;
      this.health = 100;
      this.maxHealth = 100;
      this.score = 0;
      this.settings = {
        sandIntensity: 1.0,
        runeGlow: true,
      };
    }

    get currentLevel() {
      return this.config.levels[this.currentLevelIndex] || this.config.levels[0];
    }

    setState(nextState) {
      if (this.current === nextState) return;
      this.current = nextState;
      this.transitionAlpha = 1;
      if (nextState === GameState.PLAYING) {
        this.levelTime = 0;
      }
    }

    startGame(levelIndex = 0) {
      this.currentLevelIndex = Math.max(0, Math.min(levelIndex, this.config.levels.length - 1));
      this.health = this.maxHealth;
      if (levelIndex === 0) {
        this.score = 0;
      }
      this.setState(GameState.PLAYING);
    }

    completeCurrentLevel() {
      this.score += 250;
      this.unlockedLevelIndex = Math.max(
        this.unlockedLevelIndex,
        Math.min(this.currentLevelIndex + 1, this.config.levels.length - 1)
      );
      this.setState(GameState.LEVEL_COMPLETE);
    }

    nextLevel() {
      if (this.currentLevelIndex + 1 < this.config.levels.length) {
        this.currentLevelIndex += 1;
        this.setState(GameState.PLAYING);
      } else {
        this.setState(GameState.TITLE);
      }
    }

    togglePause() {
      if (this.current === GameState.PLAYING) {
        this.setState(GameState.PAUSED);
      } else if (this.current === GameState.PAUSED) {
        this.setState(GameState.PLAYING);
      }
    }

    update(dt) {
      this.elapsedTime += dt;
      if (this.current === GameState.PLAYING) {
        this.levelTime += dt;
      }
      if (this.transitionAlpha > 0) {
        this.transitionAlpha = Math.max(0, this.transitionAlpha - dt * 2.2);
      }
    }
  }

  class PlatformManager {
    constructor(config) {
      this.config = config;
      this.tiles = [];
      this.dustParticles = [];
      this.reset();
    }

    reset(levelConfig = null) {
      const src = levelConfig || this.config;
      const platforms = src.platforms || this.config.platforms || [];
      const gears = src.gears || this.config.gears || [];
      const moving = src.movingPlatforms || this.config.movingPlatforms || [];
      const stations = src.stroboscopeStations || this.config.stroboscopeStations || [];
      const checkpoints = src.checkpoints || this.config.checkpoints || [];
      const rawObjectives = src.objectives || (src.objective ? [src.objective] : this.config.objective ? [this.config.objective] : []);
      const exit = src.exit || this.config.exit || null;

      this.spawnPoint = src.spawn ? { ...src.spawn } : { x: 120, y: this.config.environment.groundY - 62 };
      this.activeCheckpoint = null;

      this.tiles = platforms.map((p, index) => ({
        id: index,
        x: p.x,
        y: p.y,
        w: p.w,
        h: p.h,
        isGround: Boolean(p.isGround),
        type: p.type || "stable",
        groupId: p.groupId || null,
        blocked: Boolean(p.blocked),
        state: "intact", // intact | cracking | collapsed
        countdown: 2.0,
        respawnTimer: 0,
        shakeX: 0,
        shakeY: 0,
      }));
      this.gears = gears.map((g) => ({
        ...g,
        angle: 0,
        strobeState: "rotating", // rotating | slowing | frozen | resuming
        speedScale: 1.0,
        windMultiplier: 1.0,
        freezeTimer: 0,
      }));
      this.stations = stations.map((s) => ({
        ...s,
        state: "ready", // ready | pulsing | cooldown
        pulseTimer: 0,
        cooldownTimer: 0,
        pulseWaveRadius: 0,
      }));
      this.movingPlatforms = moving.map((mp, idx) => ({
        id: `mp_${idx}`,
        baseX: mp.x,
        baseY: mp.y,
        x: mp.x,
        y: mp.y,
        w: mp.w,
        h: mp.h,
        gearId: mp.gearId,
        axis: mp.axis,
        range: mp.range,
        speed: mp.speed,
        phase: 0,
        dx: 0,
        dy: 0,
        type: "moving",
        state: "intact",
      }));
      this.checkpoints = checkpoints.map((cp, idx) => ({
        id: `cp_${idx}`,
        x: cp.x,
        y: cp.y,
        activated: false,
      }));
      this.objective = null;
      this.objectives = rawObjectives.map((obj, idx) => ({
        id: obj.id || `obj_${idx}`,
        ...obj,
        collected: false,
      }));
      this.networkSequenceStep = 0;
      this.networkTotalSteps = this.stations.filter((s) => typeof s.order === "number").length;
      this.networkUnlocked = this.networkTotalSteps === 0;
      this.exit = exit ? { ...exit } : null;
      this.dustParticles = [];
    }

    areAllObjectivesCollected() {
      return this.objectives.every((o) => o.collected);
    }

    getRespawnPoint() {
      if (this.activeCheckpoint) {
        return { x: this.activeCheckpoint.x - 18, y: this.activeCheckpoint.y - 64 };
      }
      return { ...this.spawnPoint };
    }

    checkInteractions(player, stateManager) {
      if (!player) return;
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;

      for (const cp of this.checkpoints) {
        if (!cp.activated) {
          const dx = px - cp.x;
          const dy = py - (cp.y - 24);
          if (dx * dx + dy * dy <= 42 * 42) {
            cp.activated = true;
            this.activeCheckpoint = cp;
            stateManager.score += 50;
            this.playCheckpointSound();
          }
        }
      }

      for (const obj of this.objectives) {
        if (!obj.collected) {
          const dx = px - obj.x;
          const dy = py - obj.y;
          if (dx * dx + dy * dy <= 34 * 34) {
            obj.collected = true;
            stateManager.score += 100;
            this.playRelicSound();
          }
        }
      }

      if (this.exit && this.areAllObjectivesCollected()) {
        const dx = px - this.exit.x;
        const dy = py - (this.exit.y - 36);
        if (dx * dx + dy * dy <= 44 * 44) {
          stateManager.completeCurrentLevel();
        }
      }
    }

    getSolidTiles() {
      return [
        ...this.tiles.filter((t) => t.state !== "collapsed" && !t.blocked),
        ...this.movingPlatforms,
      ];
    }

    isUnstableType(type) {
      return type === "unstable" || type === "unstable_warning" || type === "unstable_linked";
    }

    triggerTile(tile) {
      if (!tile || !this.isUnstableType(tile.type) || tile.state !== "intact") return;
      tile.state = "cracking";
      tile.countdown = 2.0;

      if (tile.groupId) {
        for (const other of this.tiles) {
          if (other.id !== tile.id && other.groupId === tile.groupId && other.state === "intact") {
            other.state = "cracking";
            other.countdown = 2.0;
          }
        }
      }
    }

    getNearestReadyStation(player) {
      if (!player) return null;
      const px = player.x + player.w * 0.5;
      const py = player.y + player.h * 0.5;
      for (const st of this.stations) {
        const dx = px - st.x;
        const dy = py - (st.y - 24);
        if (dx * dx + dy * dy <= 72 * 72) {
          return st;
        }
      }
      return null;
    }

    activateNearestStation(player) {
      const st = this.getNearestReadyStation(player);
      if (!st || st.state !== "ready") return false;
      st.state = "pulsing";
      st.pulseTimer = st.freezeDuration;
      st.pulseWaveRadius = 10;

      for (const gear of this.gears) {
        if (st.gearIds.includes(gear.id)) {
          gear.strobeState = "slowing";
          gear.freezeTimer = st.freezeDuration;
        }
      }

      // Obelisk network sequence check
      if (this.networkTotalSteps > 0 && !this.networkUnlocked && typeof st.order === "number") {
        if (st.order === this.networkSequenceStep + 1) {
          this.networkSequenceStep += 1;
          this._playTone(440 + this.networkSequenceStep * 110, 0.18, "sine");
          if (this.networkSequenceStep >= this.networkTotalSteps) {
            this.networkUnlocked = true;
            for (const tile of this.tiles) {
              tile.blocked = false;
            }
            this._playTone(880, 0.35, "triangle");
          }
        } else {
          this.networkSequenceStep = 0;
          this._playTone(190, 0.22, "sawtooth");
        }
      } else {
        this._playTone(520, 0.14, "sine");
      }
      return true;
    }

    _ensureAudioContext() {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      if (!this._audioCtx) {
        this._audioCtx = new AudioCtx();
      }
      if (this._audioCtx.state === "suspended") {
        this._audioCtx.resume().catch(() => {});
      }
      return this._audioCtx;
    }

    _playTone(freq, duration, type = "sine", volume = 0.06, endFreq = null) {
      try {
        const ctx = this._ensureAudioContext();
        if (!ctx || ctx.state !== "running") return;

        const now = ctx.currentTime;
        if (this._lastToneTime && now - this._lastToneTime < 0.04) return;
        this._lastToneTime = now;

        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        if (endFreq !== null) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
        }
        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration);
      } catch (_) {
        // Ignore audio errors if blocked by browser autoplay policy
      }
    }

    playJumpSound() {
      this._playTone(260, 0.14, "sine", 0.055, 520);
    }

    playLandSound() {
      this._playTone(135, 0.08, "triangle", 0.045, 75);
    }

    playRelicSound() {
      this._playTone(587.33, 0.22, "triangle", 0.065, 880);
    }

    playCheckpointSound() {
      this._playTone(440, 0.2, "sine", 0.055, 660);
    }

    setAudioPaused(paused) {
      try {
        if (!this._audioCtx) return;
        if (paused && this._audioCtx.state === "running") {
          this._audioCtx.suspend().catch(() => {});
        } else if (!paused && this._audioCtx.state === "suspended") {
          this._audioCtx.resume().catch(() => {});
        }
      } catch (_) {
        // Ignore audio errors
      }
    }

    startAmbientMusic() {
      // Unlock/resume AudioContext on first user interaction without starting
      // harsh continuous oscillators that sound like distorted buzzing.
      this._ensureAudioContext();
      this._ambientStarted = true;
    }

    update(dt, standingTile, windForce = 0, windSystem = null) {
      if (standingTile) {
        this.triggerTile(standingTile);
      }

      for (const tile of this.tiles) {
        if (tile.state === "cracking") {
          tile.countdown = Math.max(0, tile.countdown - dt);
          const progress = 1 - tile.countdown / 2.0;
          const intensity = 1.5 + progress * 4.5;
          tile.shakeX = (Math.random() - 0.5) * intensity;
          tile.shakeY = (Math.random() - 0.5) * (intensity * 0.5);

          // Falling sand particles during cracking
          if (Math.random() < 0.35 + progress * 0.45) {
            this.dustParticles.push({
              x: tile.x + Math.random() * tile.w,
              y: tile.y + tile.h,
              vx: windForce * 0.25 + (Math.random() - 0.5) * 20,
              vy: 30 + Math.random() * 50,
              radius: 1.5 + Math.random() * 2.0,
              life: 0.4 + Math.random() * 0.35,
            });
          }

          if (tile.countdown <= 0) {
            tile.state = "collapsed";
            tile.shakeX = 0;
            tile.shakeY = 0;
            tile.respawnTimer = 4.5;
            this._spawnDust(tile);
          }
        } else if (tile.state === "collapsed") {
          tile.respawnTimer -= dt;
          if (tile.respawnTimer <= 0) {
            tile.state = "intact";
            tile.countdown = 2.0;
          }
        }
      }

      for (const st of this.stations) {
        if (st.state === "pulsing") {
          st.pulseTimer -= dt;
          st.pulseWaveRadius += 420 * dt;
          if (st.pulseTimer <= 0) {
            st.state = "cooldown";
            st.cooldownTimer = st.cooldownDuration;
            st.pulseWaveRadius = 0;
          }
        } else if (st.state === "cooldown") {
          st.cooldownTimer -= dt;
          if (st.cooldownTimer <= 0) {
            st.state = "ready";
            st.cooldownTimer = 0;
          }
        }
      }

      for (const gear of this.gears) {
        if (gear.strobeState === "slowing") {
          gear.speedScale = Math.max(0, gear.speedScale - dt * 2.2);
          if (gear.speedScale <= 0) {
            gear.strobeState = "frozen";
          }
        } else if (gear.strobeState === "frozen") {
          gear.freezeTimer -= dt;
          if (gear.freezeTimer <= 0) {
            gear.strobeState = "resuming";
          }
        } else if (gear.strobeState === "resuming") {
          gear.speedScale = Math.min(1.0, gear.speedScale + dt * 1.5);
          if (gear.speedScale >= 1.0) {
            gear.strobeState = "rotating";
          }
        }
        // Smoothly adjust gear speed based on wind direction and intensity
        let targetWindMult = 1.0;
        if (windSystem && windSystem.enabled) {
          const sameDir = Math.sign(gear.speed) === Math.sign(windSystem.direction);
          const delta = windSystem.intensity * 0.65;
          targetWindMult = sameDir ? 1.0 + delta : Math.max(0.35, 1.0 - delta);
        }
        gear.windMultiplier += (targetWindMult - gear.windMultiplier) * Math.min(1, dt * 2.5);

        gear.angle += gear.speed * gear.speedScale * gear.windMultiplier * dt;
      }

      for (const mp of this.movingPlatforms) {
        const prevX = mp.x;
        const prevY = mp.y;
        const linkedGear = this.gears.find((g) => g.id === mp.gearId);
        const scale = linkedGear ? linkedGear.speedScale * linkedGear.windMultiplier : 1.0;
        mp.phase += mp.speed * scale * dt;
        const offset = Math.sin(mp.phase) * mp.range;
        if (mp.axis === "x") {
          mp.x = mp.baseX + offset;
        } else {
          mp.y = mp.baseY + offset;
        }
        mp.dx = mp.x - prevX;
        mp.dy = mp.y - prevY;
      }

      for (let i = this.dustParticles.length - 1; i >= 0; i--) {
        const d = this.dustParticles[i];
        d.x += (d.vx + windForce * 0.35) * dt;
        d.y += d.vy * dt;
        d.vy += 280 * dt;
        d.life -= dt;
        if (d.life <= 0) {
          this.dustParticles.splice(i, 1);
        }
      }
    }

    _spawnDust(tile) {
      for (let i = 0; i < 22; i++) {
        this.dustParticles.push({
          x: tile.x + Math.random() * tile.w,
          y: tile.y + Math.random() * tile.h,
          vx: (Math.random() - 0.5) * 140,
          vy: -40 - Math.random() * 110,
          radius: 2.5 + Math.random() * 4.5,
          life: 0.55 + Math.random() * 0.45,
          maxLife: 1.0,
        });
      }
    }
  }

  class WindSystem {
    constructor() {
      this.reset(false);
    }

    reset(enabled = false) {
      this.enabled = enabled;
      this.direction = 1;
      this.targetDirection = 1;
      this.intensity = enabled ? 0.25 : 0.2;
      this.targetIntensity = this.intensity;
      this.changeTimer = 4.5;
      this.maxForce = 175;
    }

    update(dt, settingsMultiplier = 1.0) {
      if (!this.enabled) {
        this.intensity = 0.2 * settingsMultiplier;
        return;
      }

      this.changeTimer -= dt;
      if (this.changeTimer <= 0) {
        this.changeTimer = 4.0 + Math.random() * 3.5;
        const presets = [0.22, 0.58, 0.96]; // Calm, Moderate, Strong
        this.targetIntensity = presets[Math.floor(Math.random() * presets.length)];
        this.targetDirection = Math.random() < 0.5 ? -1 : 1;
      }

      const lerpRate = Math.min(1, dt * 0.9);
      this.intensity += (this.targetIntensity * settingsMultiplier - this.intensity) * lerpRate;
      this.direction += (this.targetDirection - this.direction) * lerpRate;
    }

    getForce() {
      if (!this.enabled) return 0;
      return this.direction * this.intensity * this.maxForce;
    }

    getLabel() {
      const absI = Math.abs(this.intensity);
      if (absI < 0.38) return "CALM";
      if (absI < 0.72) return "MODERATE";
      return "STRONG";
    }
  }

  global.ObeliskGame = global.ObeliskGame || {};
  global.ObeliskGame.GameState = GameState;
  global.ObeliskGame.StateManager = StateManager;
  global.ObeliskGame.PlatformManager = PlatformManager;
  global.ObeliskGame.WindSystem = WindSystem;
})(window);
