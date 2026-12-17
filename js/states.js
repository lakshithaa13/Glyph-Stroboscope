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

    reset() {
      this.tiles = (this.config.platforms || []).map((p, index) => ({
        id: index,
        x: p.x,
        y: p.y,
        w: p.w,
        h: p.h,
        isGround: Boolean(p.isGround),
        type: p.type || "stable",
        state: "intact", // intact | cracking | collapsed
        countdown: 2.0,
        respawnTimer: 0,
        shakeX: 0,
        shakeY: 0,
      }));
      this.gears = (this.config.gears || []).map((g) => ({
        ...g,
        angle: 0,
      }));
      this.movingPlatforms = (this.config.movingPlatforms || []).map((mp, idx) => ({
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
      this.dustParticles = [];
    }

    getSolidTiles() {
      return [
        ...this.tiles.filter((t) => t.state !== "collapsed"),
        ...this.movingPlatforms,
      ];
    }

    triggerTile(tile) {
      if (!tile || tile.type !== "unstable" || tile.state !== "intact") return;
      tile.state = "cracking";
      tile.countdown = 2.0;
    }

    update(dt, standingTile) {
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

      for (const gear of this.gears) {
        gear.angle += gear.speed * dt;
      }

      for (const mp of this.movingPlatforms) {
        const prevX = mp.x;
        const prevY = mp.y;
        mp.phase += mp.speed * dt;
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
        d.x += d.vx * dt;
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

  global.ObeliskGame = global.ObeliskGame || {};
  global.ObeliskGame.GameState = GameState;
  global.ObeliskGame.StateManager = StateManager;
  global.ObeliskGame.PlatformManager = PlatformManager;
})(window);
