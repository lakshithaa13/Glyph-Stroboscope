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

  global.ObeliskGame = global.ObeliskGame || {};
  global.ObeliskGame.GameState = GameState;
  global.ObeliskGame.StateManager = StateManager;
})(window);
