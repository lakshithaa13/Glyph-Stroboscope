(function (global) {
  "use strict";

  const { Config, GameState, StateManager, DesertRenderer } = global.ObeliskGame;

  class Game {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.stateManager = new StateManager(Config);
      this.renderer = new DesertRenderer(this.canvas, Config);
      this.lastTimestamp = 0;
      this.rafId = null;

      this._bindEvents();
    }

    _bindEvents() {
      window.addEventListener("resize", () => this.renderer.resize());

      window.addEventListener("keydown", (event) => {
        if (event.code === "Space") {
          event.preventDefault();
          if (this.stateManager.current === GameState.TITLE) {
            this.stateManager.startGame(0);
          } else if (this.stateManager.current === GameState.LEVEL_COMPLETE) {
            this.stateManager.nextLevel();
          }
        } else if (event.code === "KeyP" || event.code === "Escape") {
          this.stateManager.togglePause();
        } else if (event.code === "KeyR" && this.stateManager.current === GameState.GAME_OVER) {
          this.stateManager.startGame(this.stateManager.currentLevelIndex);
        }
      });

      this.canvas.addEventListener("click", () => {
        if (this.stateManager.current === GameState.TITLE) {
          this.stateManager.startGame(0);
        } else if (this.stateManager.current === GameState.LEVEL_COMPLETE) {
          this.stateManager.nextLevel();
        }
      });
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
      if (this.stateManager.current !== GameState.PAUSED) {
        this.renderer.update(dt, this.stateManager);
      }
    }

    render() {
      this.renderer.render(this.stateManager);
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const game = new Game();
    game.start();
  });
})(window);
