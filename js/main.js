(function (global) {
  "use strict";

  const { Config, GameState, StateManager, PlatformManager, WindSystem, DesertRenderer, Player } = global.ObeliskGame;

  class Game {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.stateManager = new StateManager(Config);
      this.platformManager = new PlatformManager(Config);
      this.windSystem = new WindSystem();
      this.renderer = new DesertRenderer(this.canvas, Config);
      this.player = new Player(Config);
      this.input = { left: false, right: false, jump: false };
      this.lastTimestamp = 0;
      this.rafId = null;

      this._bindEvents();
    }

    _bindEvents() {
      window.addEventListener("resize", () => this.renderer.resize());

      window.addEventListener("keydown", (event) => {
        this.platformManager.startAmbientMusic();
        if (event.code === "ArrowLeft" || event.code === "KeyA") {
          this.input.left = true;
        } else if (event.code === "ArrowRight" || event.code === "KeyD") {
          this.input.right = true;
        } else if (event.code === "ArrowUp" || event.code === "KeyW") {
          event.preventDefault();
          this.input.jump = true;
        } else if (event.code === "Space") {
          event.preventDefault();
          if (this.stateManager.current === GameState.PLAYING) {
            this.input.jump = true;
          } else if (this.stateManager.current === GameState.TITLE) {
            this._resetLevelEntities(0);
            this.stateManager.startGame(0);
          } else if (this.stateManager.current === GameState.LEVEL_COMPLETE) {
            this.stateManager.nextLevel();
            this._resetLevelEntities(this.stateManager.currentLevelIndex);
          }
        } else if (event.code === "KeyE" || event.code === "KeyF") {
          if (this.stateManager.current === GameState.PLAYING) {
            this.platformManager.activateNearestStation(this.player);
          }
        } else if (event.code === "KeyP" || event.code === "Escape") {
          this.stateManager.togglePause();
          this.platformManager.setAudioPaused(this.stateManager.current === GameState.PAUSED);
        } else if (event.code === "KeyR" && this.stateManager.current === GameState.GAME_OVER) {
          this._resetLevelEntities(this.stateManager.currentLevelIndex);
          this.stateManager.startGame(this.stateManager.currentLevelIndex);
        }
      });

      window.addEventListener("keyup", (event) => {
        if (event.code === "ArrowLeft" || event.code === "KeyA") {
          this.input.left = false;
        } else if (event.code === "ArrowRight" || event.code === "KeyD") {
          this.input.right = false;
        } else if (event.code === "ArrowUp" || event.code === "KeyW" || event.code === "Space") {
          this.input.jump = false;
        }
      });

      this.canvas.addEventListener("mousemove", (event) => {
        const pos = this._getCanvasCoords(event);
        const hit = this._findButtonAt(pos.x, pos.y);
        this.renderer.hoveredButtonId = hit ? hit.id : null;
        this.canvas.style.cursor = hit ? "pointer" : "default";
      });

      this.canvas.addEventListener("click", (event) => {
        this.platformManager.startAmbientMusic();
        const pos = this._getCanvasCoords(event);
        const hit = this._findButtonAt(pos.x, pos.y);
        if (hit) {
          this._handleButtonAction(hit.action);
          return;
        }
        if (this.stateManager.current === GameState.LEVEL_COMPLETE) {
          this.stateManager.nextLevel();
        }
      });
    }

    _getCanvasCoords(event) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = Config.canvas.width / rect.width;
      const scaleY = Config.canvas.height / rect.height;
      return {
        x: (event.clientX - rect.left) * scaleX,
        y: (event.clientY - rect.top) * scaleY,
      };
    }

    _findButtonAt(x, y) {
      return this.renderer.buttons.find(
        (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h
      );
    }

    _resetLevelEntities(levelIndex = this.stateManager.currentLevelIndex) {
      const level = Config.levels[levelIndex] || Config.levels[0];
      this.platformManager.reset(level);
      this.windSystem.reset(Boolean(level.windEnabled));
      this.player.reset(this.platformManager.getRespawnPoint());
    }

    _handleButtonAction(action) {
      if (action === "play") {
        this._resetLevelEntities(0);
        this.stateManager.startGame(0);
      } else if (action === "next_level" || action === "continue") {
        this.stateManager.nextLevel();
        this._resetLevelEntities(this.stateManager.currentLevelIndex);
      } else if (action === "replay" || action === "restart") {
        this._resetLevelEntities(this.stateManager.currentLevelIndex);
        this.stateManager.startGame(this.stateManager.currentLevelIndex);
      } else if (action === "levels") {
        this.stateManager.setState(GameState.LEVEL_SELECT);
      } else if (action === "settings") {
        this.stateManager.setState(GameState.SETTINGS);
      } else if (action === "instructions") {
        this.stateManager.setState(GameState.INSTRUCTIONS);
      } else if (action === "back" || action === "main_menu") {
        this.stateManager.setState(GameState.TITLE);
      } else if (action === "pause" || action === "resume") {
        this.stateManager.togglePause();
        this.platformManager.setAudioPaused(this.stateManager.current === GameState.PAUSED);
      } else if (action.startsWith("start_level_")) {
        const idx = parseInt(action.replace("start_level_", ""), 10);
        if (idx <= this.stateManager.unlockedLevelIndex) {
          this._resetLevelEntities(idx);
          this.stateManager.startGame(idx);
        }
      } else if (action === "toggle_sand") {
        const levels = [0.5, 1.0, 1.5];
        const currentIdx = levels.indexOf(this.stateManager.settings.sandIntensity);
        this.stateManager.settings.sandIntensity = levels[(currentIdx + 1) % levels.length];
      } else if (action === "toggle_glow") {
        this.stateManager.settings.runeGlow = !this.stateManager.settings.runeGlow;
      }
    }

    start() {
      this.lastTimestamp = performance.now();
      const loop = (timestamp) => {
        const rawDt = (timestamp - this.lastTimestamp) / 1000;
        this.lastTimestamp = timestamp;
        const dt = Math.min(Math.max(rawDt, 0), Config.timing.maxDelta);

        this.update(dt);
        this.render();

        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }

    update(dt) {
      this.stateManager.update(dt);
      if (this.stateManager.current === GameState.PLAYING) {
        this.windSystem.update(dt, this.stateManager.settings.sandIntensity);
        const solidTiles = this.platformManager.getSolidTiles();
        const windForce = this.windSystem.getForce();
        this.player.update(dt, this.input, solidTiles, this.platformManager.gears, windForce);
        if (this.player.justJumped) {
          this.platformManager.playJumpSound();
        } else if (this.player.justLanded) {
          this.platformManager.playLandSound();
        }
        this.platformManager.update(dt, this.player.standingTile, windForce, this.windSystem);
        this.platformManager.checkInteractions(this.player, this.stateManager);

        if (this.player.hasFallen()) {
          this.stateManager.health = Math.max(0, this.stateManager.health - 25);
          if (this.stateManager.health <= 0) {
            this.stateManager.setState(GameState.GAME_OVER);
          } else {
            this.player.reset(this.platformManager.getRespawnPoint());
          }
        }
      }
      if (this.stateManager.current !== GameState.PAUSED) {
        this.renderer.update(dt, this.stateManager, this.windSystem);
      }
    }

    render() {
      this.renderer.render(this.stateManager, this.player, this.platformManager, this.windSystem);
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const game = new Game();
    game.start();
  });
})(window);
