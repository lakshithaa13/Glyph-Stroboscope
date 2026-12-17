(function (global) {
  "use strict";

  class DesertRenderer {
    constructor(canvas, config) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.config = config;
      this.width = config.canvas.width;
      this.height = config.canvas.height;
      this.particles = this._createParticles(config.environment.particleCount);
      this.resize();
    }

    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, this.config.canvas.maxDpr);
      this.canvas.width = this.width * dpr;
      this.canvas.height = this.height * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    _createParticles(count) {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push({
          x: Math.random() * this.width,
          y: Math.random() * this.height,
          radius: 0.8 + Math.random() * 2.2,
          speedX: 0.5 + Math.random() * 1.4,
          speedY: -0.15 + Math.random() * 0.3,
          alpha: 0.15 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2,
        });
      }
      return list;
    }

    update(dt, stateManager) {
      const wind = this.config.environment.windSpeed * stateManager.currentLevel.windMultiplier;
      for (const p of this.particles) {
        p.x += p.speedX * wind * dt;
        p.y += (p.speedY * wind * 0.35 + Math.sin(stateManager.elapsedTime * 1.8 + p.phase) * 6) * dt;

        if (p.x > this.width + 10) p.x = -10;
        if (p.y < -10) p.y = this.height + 10;
        if (p.y > this.height + 10) p.y = -10;
      }
    }

    render(stateManager) {
      const ctx = this.ctx;
      const level = stateManager.currentLevel;
      const t = stateManager.elapsedTime;

      ctx.clearRect(0, 0, this.width, this.height);

      this._drawSky(ctx, level, t);
      this._drawSun(ctx, t);
      this._drawDunes(ctx, t);
      this._drawObelisk(ctx, level, t);
      this._drawForegroundSand(ctx, t);
      this._drawParticles(ctx);
      this._drawVignette(ctx);
      this._drawUI(ctx, stateManager);
    }

    _drawSky(ctx, level, t) {
      const grad = ctx.createLinearGradient(0, 0, 0, this.height * 0.78);
      grad.addColorStop(0, level.skyTop);
      grad.addColorStop(0.52, level.skyMid);
      grad.addColorStop(1, level.skyHorizon);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, this.width, this.height);

      // Subtle atmospheric haze bands
      ctx.save();
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = "#ffe5b4";
      for (let i = 0; i < 3; i++) {
        const y = 170 + i * 55 + Math.sin(t * 0.25 + i) * 6;
        ctx.beginPath();
        ctx.ellipse(this.width * 0.5, y, this.width * 0.65, 22, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawSun(ctx, t) {
      const sunX = this.width * 0.24;
      const sunY = this.height * 0.28;
      const pulse = 1 + Math.sin(t * 0.8) * 0.025;

      const glow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 210 * pulse);
      glow.addColorStop(0, "rgba(255, 245, 205, 0.92)");
      glow.addColorStop(0.22, "rgba(255, 205, 120, 0.45)");
      glow.addColorStop(0.6, "rgba(235, 130, 65, 0.14)");
      glow.addColorStop(1, "rgba(235, 130, 65, 0)");

      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 210 * pulse, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = this.config.palette.sunCore;
      ctx.beginPath();
      ctx.arc(sunX, sunY, 38, 0, Math.PI * 2);
      ctx.fill();
    }

    _drawDunes(ctx, t) {
      // Far dune ridge
      ctx.fillStyle = this.config.palette.farDune;
      ctx.beginPath();
      ctx.moveTo(0, this.height * 0.62);
      ctx.bezierCurveTo(
        this.width * 0.25,
        this.height * 0.51,
        this.width * 0.48,
        this.height * 0.64,
        this.width * 0.72,
        this.height * 0.53
      );
      ctx.bezierCurveTo(
        this.width * 0.86,
        this.height * 0.47,
        this.width * 0.95,
        this.height * 0.55,
        this.width,
        this.height * 0.58
      );
      ctx.lineTo(this.width, this.height);
      ctx.lineTo(0, this.height);
      ctx.closePath();
      ctx.fill();

      // Mid dune ridge
      const midGrad = ctx.createLinearGradient(0, this.height * 0.55, 0, this.height * 0.85);
      midGrad.addColorStop(0, this.config.palette.midDune);
      midGrad.addColorStop(1, "#7d4528");
      ctx.fillStyle = midGrad;
      ctx.beginPath();
      ctx.moveTo(0, this.height * 0.69);
      ctx.bezierCurveTo(
        this.width * 0.18,
        this.height * 0.61,
        this.width * 0.36,
        this.height * 0.73,
        this.width * 0.58,
        this.height * 0.65
      );
      ctx.bezierCurveTo(
        this.width * 0.78,
        this.height * 0.58,
        this.width * 0.91,
        this.height * 0.68,
        this.width,
        this.height * 0.66
      );
      ctx.lineTo(this.width, this.height);
      ctx.lineTo(0, this.height);
      ctx.closePath();
      ctx.fill();

      // Subtle heat shimmer near horizon
      ctx.save();
      ctx.globalAlpha = 0.09;
      ctx.fillStyle = "#ffcf8c";
      ctx.fillRect(0, this.height * 0.6 + Math.sin(t * 1.2) * 2, this.width, 8);
      ctx.restore();
    }

    _drawObelisk(ctx, level, t) {
      const cx = this.width * 0.68;
      const baseY = this.height * 0.77;
      const shaftHeight = 310;
      const baseHalfW = 36;
      const topHalfW = 20;
      const capHeight = 46;
      const topY = baseY - shaftHeight;

      ctx.save();

      // Grounded shadow cast by the obelisk
      ctx.fillStyle = "rgba(28, 14, 10, 0.36)";
      ctx.beginPath();
      ctx.moveTo(cx - baseHalfW, baseY);
      ctx.lineTo(cx + baseHalfW, baseY);
      ctx.lineTo(cx + 210, baseY + 34);
      ctx.lineTo(cx + 125, baseY + 42);
      ctx.closePath();
      ctx.fill();

      // Pedestal
      ctx.fillStyle = "#4b3326";
      ctx.fillRect(cx - 54, baseY - 18, 108, 22);
      ctx.fillStyle = "#6e4e3a";
      ctx.fillRect(cx - 46, baseY - 26, 92, 10);

      // Left lit face
      const litGrad = ctx.createLinearGradient(cx - baseHalfW, topY, cx, baseY);
      litGrad.addColorStop(0, "#8c654b");
      litGrad.addColorStop(1, this.config.palette.obeliskLight);
      ctx.fillStyle = litGrad;
      ctx.beginPath();
      ctx.moveTo(cx - baseHalfW, baseY - 24);
      ctx.lineTo(cx - topHalfW, topY);
      ctx.lineTo(cx, topY);
      ctx.lineTo(cx, baseY - 24);
      ctx.closePath();
      ctx.fill();

      // Right shadowed face
      ctx.fillStyle = this.config.palette.obeliskShadow;
      ctx.beginPath();
      ctx.moveTo(cx, baseY - 24);
      ctx.lineTo(cx, topY);
      ctx.lineTo(cx + topHalfW, topY);
      ctx.lineTo(cx + baseHalfW, baseY - 24);
      ctx.closePath();
      ctx.fill();

      // Golden pyramidion capstone
      ctx.fillStyle = this.config.palette.obeliskGold;
      ctx.beginPath();
      ctx.moveTo(cx - topHalfW, topY);
      ctx.lineTo(cx, topY - capHeight);
      ctx.lineTo(cx, topY);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#b88735";
      ctx.beginPath();
      ctx.moveTo(cx, topY);
      ctx.lineTo(cx, topY - capHeight);
      ctx.lineTo(cx + topHalfW, topY);
      ctx.closePath();
      ctx.fill();

      // Glowing ancient hieroglyphs along the shaft
      const glowAlpha = 0.48 + Math.sin(t * 2.2) * 0.28;
      ctx.strokeStyle = level.runeColor;
      ctx.fillStyle = level.runeColor;
      ctx.shadowColor = level.runeColor;
      ctx.shadowBlur = 12;
      ctx.globalAlpha = glowAlpha;
      ctx.lineWidth = 2;

      for (let i = 0; i < 6; i++) {
        const ry = topY + 34 + i * 40;
        const rx = cx - 10;
        ctx.beginPath();
        ctx.moveTo(rx - 5, ry);
        ctx.lineTo(rx + 5, ry);
        ctx.moveTo(rx, ry - 6);
        ctx.lineTo(rx, ry + 6);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(rx, ry + 13, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    _drawForegroundSand(ctx, t) {
      const grad = ctx.createLinearGradient(0, this.height * 0.72, 0, this.height);
      grad.addColorStop(0, this.config.palette.nearDune);
      grad.addColorStop(1, "#6f3b21");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, this.height * 0.78);
      ctx.bezierCurveTo(
        this.width * 0.28,
        this.height * 0.71,
        this.width * 0.56,
        this.height * 0.82,
        this.width,
        this.height * 0.74
      );
      ctx.lineTo(this.width, this.height);
      ctx.lineTo(0, this.height);
      ctx.closePath();
      ctx.fill();

      // Soft drifting sand mist
      ctx.save();
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = "#f7c78e";
      const drift = Math.sin(t * 0.6) * 20;
      ctx.beginPath();
      ctx.ellipse(this.width * 0.5 + drift, this.height * 0.84, this.width * 0.6, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    _drawParticles(ctx) {
      ctx.save();
      ctx.fillStyle = "#f7d9a8";
      for (const p of this.particles) {
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _drawVignette(ctx) {
      const vig = ctx.createRadialGradient(
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.25,
        this.width * 0.5,
        this.height * 0.5,
        this.width * 0.72
      );
      vig.addColorStop(0, "rgba(0, 0, 0, 0)");
      vig.addColorStop(1, "rgba(8, 4, 2, 0.58)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.width, this.height);
    }

    _drawUI(ctx, stateManager) {
      const { GameState } = global.ObeliskGame;
      const level = stateManager.currentLevel;

      if (stateManager.current === GameState.TITLE) {
        this._drawCenteredPanel(
          ctx,
          this.config.title,
          this.config.subtitle,
          "Press SPACE or CLICK to Begin"
        );
      } else if (stateManager.current === GameState.PLAYING) {
        this._drawHud(ctx, level, stateManager.levelTime);
      } else if (stateManager.current === GameState.PAUSED) {
        this._drawHud(ctx, level, stateManager.levelTime);
        this._drawCenteredPanel(ctx, "PAUSED", `Level ${level.id}: ${level.name}`, "Press P or ESC to Resume");
      } else if (stateManager.current === GameState.LEVEL_COMPLETE) {
        this._drawCenteredPanel(
          ctx,
          "CHAMBER UNLOCKED",
          `Completed ${level.name}`,
          "Press SPACE for Next Level"
        );
      } else if (stateManager.current === GameState.GAME_OVER) {
        this._drawCenteredPanel(ctx, "SWALLOWED BY THE SANDS", level.name, "Press R to Retry");
      }

      if (stateManager.transitionAlpha > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(10, 6, 4, ${stateManager.transitionAlpha})`;
        ctx.fillRect(0, 0, this.width, this.height);
        ctx.restore();
      }
    }

    _drawHud(ctx, level, levelTime) {
      ctx.save();
      ctx.fillStyle = this.config.palette.uiPanel;
      ctx.fillRect(28, 24, 330, 58);
      ctx.strokeStyle = "rgba(244, 200, 106, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(28, 24, 330, 58);

      ctx.fillStyle = this.config.palette.uiText;
      ctx.font = "600 18px Georgia, serif";
      ctx.fillText(`LEVEL ${level.id} / ${this.config.levels.length} — ${level.name.toUpperCase()}`, 44, 49);

      ctx.fillStyle = this.config.palette.uiMuted;
      ctx.font = "14px Georgia, serif";
      ctx.fillText(`Time: ${levelTime.toFixed(1)}s   |   [P] Pause`, 44, 70);
      ctx.restore();
    }

    _drawCenteredPanel(ctx, heading, subheading, prompt) {
      ctx.save();
      ctx.textAlign = "center";

      ctx.fillStyle = this.config.palette.uiText;
      ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
      ctx.shadowBlur = 18;
      ctx.font = "700 46px Georgia, serif";
      ctx.fillText(heading, this.width * 0.5, this.height * 0.41);

      ctx.fillStyle = this.config.palette.uiMuted;
      ctx.font = "italic 22px Georgia, serif";
      ctx.fillText(subheading, this.width * 0.5, this.height * 0.48);

      ctx.fillStyle = this.config.palette.obeliskGold;
      ctx.font = "600 17px Georgia, serif";
      ctx.fillText(prompt, this.width * 0.5, this.height * 0.56);
      ctx.restore();
    }
  }

  global.ObeliskGame = global.ObeliskGame || {};
  global.ObeliskGame.DesertRenderer = DesertRenderer;
})(window);
