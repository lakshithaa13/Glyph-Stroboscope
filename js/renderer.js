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
      this.buttons = [];
      this.hoveredButtonId = null;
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

    update(dt, stateManager, windSystem = null) {
      const intensity = stateManager.settings ? stateManager.settings.sandIntensity : 1.0;
      const windDir = windSystem && windSystem.enabled ? windSystem.direction : 1;
      const windScale = windSystem && windSystem.enabled ? 0.6 + windSystem.intensity * 2.2 : 1.0;
      const wind = this.config.environment.windSpeed * stateManager.currentLevel.windMultiplier * intensity * windScale;

      for (const p of this.particles) {
        p.x += p.speedX * wind * windDir * dt;
        p.y += (p.speedY * wind * 0.35 + Math.sin(stateManager.elapsedTime * 1.8 + p.phase) * 6) * dt;

        if (p.x > this.width + 10) p.x = -10;
        if (p.x < -10) p.x = this.width + 10;
        if (p.y < -10) p.y = this.height + 10;
        if (p.y > this.height + 10) p.y = -10;
      }
    }

    render(stateManager, player, platformManager, windSystem = null) {
      const ctx = this.ctx;
      const level = stateManager.currentLevel;
      const t = stateManager.elapsedTime;
      const { GameState } = global.ObeliskGame;

      ctx.clearRect(0, 0, this.width, this.height);

      this._drawSky(ctx, level, t);
      this._drawSun(ctx, t);
      this._drawDunes(ctx, t);
      if (level.theme === "crimson_monoliths") {
        this._drawLevel4MonolithsAndTemple(ctx, level, t);
      } else if (level.theme === "final_court") {
        this._drawLevel5FinalCourt(ctx, level, t);
      }
      this._drawObelisk(ctx, level, t, stateManager);
      this._drawForegroundSand(ctx, t);

      if (
        stateManager.current === GameState.PLAYING ||
        stateManager.current === GameState.PAUSED ||
        stateManager.current === GameState.LEVEL_COMPLETE ||
        stateManager.current === GameState.GAME_OVER
      ) {
        this._drawGearsAndLinkages(ctx, platformManager);
        this._drawPlatforms(ctx, platformManager);
        this._drawStroboscopeStations(ctx, platformManager, player, t);
        this._drawObjectivesAndExit(ctx, platformManager, t);
        if (player) {
          player.render(ctx);
        }
      }

      this._drawParticles(ctx, windSystem);
      this._drawVignette(ctx);
      this._drawUI(ctx, stateManager, windSystem);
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
        // Unsafe hazard ring on active rotating gear obstacles
        if (gear.isObstacle && gear.strobeState === "rotating") {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 92, 68, 0.55)";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(gear.x, gear.y, r + 9, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#ff785c";
          ctx.font = "600 10px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText("UNSAFE", gear.x, gear.y - r - 14);
          ctx.restore();
        }

        // Wind-driven speed indicator on active gears
        if (gear.strobeState === "rotating" && gear.windMultiplier && Math.abs(gear.windMultiplier - 1.0) > 0.08) {
          ctx.save();
          const boosted = gear.windMultiplier > 1.0;
          ctx.fillStyle = boosted ? "#ff9d5c" : "#56e5d5";
          ctx.font = "600 11px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText(`×${gear.windMultiplier.toFixed(1)}`, gear.x, gear.y + r + 18);
          ctx.restore();
        }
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

    _drawLevel4MonolithsAndTemple(ctx, level, t) {
      ctx.save();

      // Massive distant sandstone monoliths
      const monoliths = [
        { x: 110, y: 180, w: 95, h: 420 },
        { x: 470, y: 140, w: 120, h: 460 },
        { x: 980, y: 165, w: 110, h: 435 },
      ];
      for (const m of monoliths) {
        const grad = ctx.createLinearGradient(m.x, m.y, m.x + m.w, m.y + m.h);
        grad.addColorStop(0, "#5e2922");
        grad.addColorStop(1, "#2a1210");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(m.x + 12, m.y);
        ctx.lineTo(m.x + m.w - 12, m.y);
        ctx.lineTo(m.x + m.w, m.y + m.h);
        ctx.lineTo(m.x, m.y + m.h);
        ctx.closePath();
        ctx.fill();

        // Subtle glowing rune seam on monolith
        ctx.strokeStyle = level.runeColor;
        ctx.globalAlpha = 0.28 + Math.sin(t * 2 + m.x) * 0.12;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(m.x + m.w * 0.5, m.y + 40);
        ctx.lineTo(m.x + m.w * 0.5, m.y + m.h - 80);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Detailed temple colonnade silhouette
      ctx.fillStyle = "rgba(42, 18, 15, 0.72)";
      ctx.fillRect(260, 410, 220, 18);
      for (let i = 0; i < 4; i++) {
        ctx.fillRect(275 + i * 56, 428, 22, 162);
      }

      // Cinematic volumetric sunbeams
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 3; i++) {
        const beamGrad = ctx.createLinearGradient(220 + i * 260, 60, 460 + i * 280, 620);
        beamGrad.addColorStop(0, "rgba(255, 168, 92, 0.14)");
        beamGrad.addColorStop(1, "rgba(255, 120, 60, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(180 + i * 260, 60);
        ctx.lineTo(290 + i * 260, 60);
        ctx.lineTo(520 + i * 280, 620);
        ctx.lineTo(350 + i * 280, 620);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    _drawLevel5FinalCourt(ctx, level, t) {
      ctx.save();

      // Twin guardian monoliths framing the final court
      const guardians = [
        { x: 75, y: 120, w: 110, h: 480 },
        { x: 1095, y: 120, w: 110, h: 480 },
      ];
      for (const g of guardians) {
        const grad = ctx.createLinearGradient(g.x, g.y, g.x + g.w, g.y + g.h);
        grad.addColorStop(0, "#3a2544");
        grad.addColorStop(1, "#180e1f");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(g.x + 14, g.y);
        ctx.lineTo(g.x + g.w - 14, g.y);
        ctx.lineTo(g.x + g.w, g.y + g.h);
        ctx.lineTo(g.x, g.y + g.h);
        ctx.closePath();
        ctx.fill();

        // Glowing cyan-gold ceremonial runes
        ctx.strokeStyle = level.runeColor;
        ctx.globalAlpha = 0.35 + Math.sin(t * 2.5 + g.x) * 0.15;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(g.x + g.w * 0.5, g.y + 45);
        ctx.lineTo(g.x + g.w * 0.5, g.y + g.h - 70);
        ctx.stroke();
        ctx.globalAlpha = 1;
      }

      // Stepped ancient court archway in the center
      ctx.fillStyle = "rgba(32, 19, 38, 0.72)";
      ctx.fillRect(430, 355, 420, 20);
      ctx.fillRect(460, 375, 28, 215);
      ctx.fillRect(792, 375, 28, 215);

      // Cinematic violet-cyan light shafts
      ctx.globalCompositeOperation = "screen";
      for (let i = 0; i < 3; i++) {
        const beamGrad = ctx.createLinearGradient(280 + i * 280, 40, 480 + i * 280, 620);
        beamGrad.addColorStop(0, "rgba(124, 247, 255, 0.14)");
        beamGrad.addColorStop(1, "rgba(212, 132, 90, 0)");
        ctx.fillStyle = beamGrad;
        ctx.beginPath();
        ctx.moveTo(240 + i * 280, 40);
        ctx.lineTo(340 + i * 280, 40);
        ctx.lineTo(540 + i * 280, 620);
        ctx.lineTo(380 + i * 280, 620);
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }

    _drawObelisk(ctx, level, t, stateManager) {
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
      if (!stateManager.settings || stateManager.settings.runeGlow) {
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

    _drawGearsAndLinkages(ctx, platformManager) {
      if (!platformManager) return;
      const gears = platformManager.gears || [];
      const movingPlatforms = platformManager.movingPlatforms || [];

      ctx.save();
      // Mechanical connecting rods from gears to moving platforms
      for (const mp of movingPlatforms) {
        const gear = gears.find((g) => g.id === mp.gearId);
        if (!gear) continue;
        ctx.strokeStyle = "rgba(184, 135, 53, 0.55)";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(gear.x, gear.y);
        ctx.lineTo(mp.x + mp.w * 0.5, mp.y + mp.h * 0.5);
        ctx.stroke();

        ctx.fillStyle = "#f4c86a";
        ctx.beginPath();
        ctx.arc(mp.x + mp.w * 0.5, mp.y + mp.h * 0.5, 4, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rotating ancient sandstone & bronze gears
      for (const gear of gears) {
        ctx.save();
        ctx.translate(gear.x, gear.y);
        ctx.rotate(gear.angle);

        const r = gear.radius;
        const teeth = gear.teeth || 12;
        const toothDepth = 8;

        // Gear teeth (bronze)
        ctx.fillStyle = "#9e6b32";
        for (let i = 0; i < teeth; i++) {
          const a = (i / teeth) * Math.PI * 2;
          ctx.save();
          ctx.rotate(a);
          ctx.fillRect(r - 4, -5, toothDepth + 2, 10);
          ctx.restore();
        }

        // Outer bronze rim
        ctx.fillStyle = "#7a4e24";
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = "#f4c86a";
        ctx.lineWidth = 2;
        ctx.stroke();

        // Inner carved sandstone disc
        const stoneGrad = ctx.createRadialGradient(-r * 0.2, -r * 0.2, 4, 0, 0, r * 0.78);
        stoneGrad.addColorStop(0, "#d49c66");
        stoneGrad.addColorStop(1, "#7c4b2c");
        ctx.fillStyle = stoneGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
        ctx.fill();

        // Spokes
        ctx.strokeStyle = "#4b2c1a";
        ctx.lineWidth = 5;
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(a) * r * 0.74, Math.sin(a) * r * 0.74);
          ctx.stroke();
        }

        // Central bronze axle
        ctx.fillStyle = "#f4c86a";
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#3a2214";
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.08, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        // Stroboscope state visual feedback ring
        if (gear.strobeState !== "rotating") {
          ctx.save();
          const isFrozen = gear.strobeState === "frozen";
          ctx.strokeStyle = isFrozen ? "#56e5d5" : "#ffd269";
          ctx.lineWidth = isFrozen ? 3 : 2;
          ctx.shadowColor = isFrozen ? "#56e5d5" : "#ffd269";
          ctx.shadowBlur = isFrozen ? 16 : 8;
          ctx.setLineDash(isFrozen ? [] : [8, 6]);
          ctx.beginPath();
          ctx.arc(gear.x, gear.y, r + 10, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = isFrozen ? "#56e5d5" : "#ffd269";
          ctx.font = "600 11px Georgia, serif";
          ctx.textAlign = "center";
          const stateLabel = isFrozen ? `FROZEN ${gear.freezeTimer.toFixed(1)}s` : gear.strobeState.toUpperCase();
          ctx.fillText(stateLabel, gear.x, gear.y - r - 16);
          ctx.restore();
        }
        // Unsafe hazard ring on active rotating gear obstacles
        if (gear.isObstacle && gear.strobeState === "rotating") {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 92, 68, 0.55)";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(gear.x, gear.y, r + 9, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#ff785c";
          ctx.font = "600 10px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText("UNSAFE", gear.x, gear.y - r - 14);
          ctx.restore();
        }

        // Wind-driven speed indicator on active gears
        if (gear.strobeState === "rotating" && gear.windMultiplier && Math.abs(gear.windMultiplier - 1.0) > 0.08) {
          ctx.save();
          const boosted = gear.windMultiplier > 1.0;
          ctx.fillStyle = boosted ? "#ff9d5c" : "#56e5d5";
          ctx.font = "600 11px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText(`×${gear.windMultiplier.toFixed(1)}`, gear.x, gear.y + r + 18);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    _drawStroboscopeStations(ctx, platformManager, player, t) {
      if (!platformManager || !platformManager.stations) return;
      const nearest = platformManager.getNearestReadyStation(player);

      ctx.save();
      // Draw obelisk network connection lines for ordered stations
      const ordered = platformManager.stations
        .filter((s) => typeof s.order === "number")
        .sort((a, b) => a.order - b.order);
      if (ordered.length > 1) {
        ctx.save();
        ctx.strokeStyle = platformManager.networkUnlocked
          ? "rgba(86, 229, 213, 0.5)"
          : "rgba(244, 200, 106, 0.25)";
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 8]);
        ctx.beginPath();
        ordered.forEach((s, idx) => {
          if (idx === 0) ctx.moveTo(s.x, s.y - 26);
          else ctx.lineTo(s.x, s.y - 26);
        });
        ctx.stroke();
        ctx.restore();
      }

      for (const st of platformManager.stations) {
        const isPulsing = st.state === "pulsing";
        const isReady = st.state === "ready";

        // Sandstone & bronze obelisk control pedestal
        ctx.fillStyle = "#5c3b28";
        ctx.fillRect(st.x - 16, st.y - 44, 32, 44);
        ctx.fillStyle = "#8c5c3e";
        ctx.fillRect(st.x - 12, st.y - 48, 24, 6);

        // Unique glowing etched symbol
        const glowColor = isPulsing ? "#56e5d5" : isReady ? "#f4c86a" : "#7c6756";
        ctx.strokeStyle = glowColor;
        ctx.fillStyle = glowColor;
        ctx.shadowColor = glowColor;
        ctx.shadowBlur = isReady || isPulsing ? 12 + Math.sin(t * 4) * 4 : 0;
        ctx.lineWidth = 2;

        if (st.symbol === "ankh") {
          ctx.beginPath();
          ctx.arc(st.x, st.y - 31, 4.5, 0, Math.PI * 2);
          ctx.moveTo(st.x, st.y - 26);
          ctx.lineTo(st.x, st.y - 16);
          ctx.moveTo(st.x - 5, st.y - 22);
          ctx.lineTo(st.x + 5, st.y - 22);
          ctx.stroke();
        } else if (st.symbol === "eye") {
          ctx.beginPath();
          ctx.ellipse(st.x, st.y - 26, 7, 4, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(st.x, st.y - 26, 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(st.x, st.y - 26, 7, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(st.x, st.y - 26, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Clear active / inactive status indicator above station
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.textAlign = "center";
        ctx.font = "600 10px Georgia, serif";
        ctx.fillStyle = isPulsing ? "#56e5d5" : isReady ? "#f4c86a" : "#8c7a6b";
        const orderPrefix = typeof st.order === "number" ? `STAGE ${st.order} ` : "";
        ctx.fillText(
          `${orderPrefix}${isPulsing ? "ACTIVE" : isReady ? "READY" : "INACTIVE"}`,
          st.x,
          st.y - 52
        );
        ctx.restore();

        // Expanding stroboscope pulse wave & beams to connected gears
        if (isPulsing) {
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - st.pulseWaveRadius / 520);
          ctx.strokeStyle = "#56e5d5";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(st.x, st.y - 26, st.pulseWaveRadius, 0, Math.PI * 2);
          ctx.stroke();

          ctx.setLineDash([6, 6]);
          for (const gId of st.gearIds) {
            const gear = platformManager.gears.find((g) => g.id === gId);
            if (!gear) continue;
            ctx.beginPath();
            ctx.moveTo(st.x, st.y - 26);
            ctx.lineTo(gear.x, gear.y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Interaction indicator when player is near
        if (nearest && nearest.id === st.id) {
          ctx.save();
          ctx.textAlign = "center";
          ctx.font = "600 13px Georgia, serif";
          ctx.fillStyle = isReady ? "#56e5d5" : "#cbb18b";
          const label = isReady
            ? "[E] ACTIVATE STROBOSCOPE"
            : st.state === "pulsing"
            ? `PULSING (${st.pulseTimer.toFixed(1)}s)`
            : `RECHARGING (${st.cooldownTimer.toFixed(1)}s)`;
          ctx.fillText(label, st.x, st.y - 62);
          ctx.restore();
        }
        // Unsafe hazard ring on active rotating gear obstacles
        if (gear.isObstacle && gear.strobeState === "rotating") {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 92, 68, 0.55)";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(gear.x, gear.y, r + 9, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#ff785c";
          ctx.font = "600 10px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText("UNSAFE", gear.x, gear.y - r - 14);
          ctx.restore();
        }

        // Wind-driven speed indicator on active gears
        if (gear.strobeState === "rotating" && gear.windMultiplier && Math.abs(gear.windMultiplier - 1.0) > 0.08) {
          ctx.save();
          const boosted = gear.windMultiplier > 1.0;
          ctx.fillStyle = boosted ? "#ff9d5c" : "#56e5d5";
          ctx.font = "600 11px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText(`×${gear.windMultiplier.toFixed(1)}`, gear.x, gear.y + r + 18);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    _drawObjectivesAndExit(ctx, platformManager, t) {
      if (!platformManager) return;
      ctx.save();

      // Checkpoints (sandstone braziers)
      for (const cp of platformManager.checkpoints || []) {
        ctx.fillStyle = "#5c3b28";
        ctx.fillRect(cp.x - 10, cp.y - 22, 20, 22);
        ctx.fillStyle = cp.activated ? "#56e5d5" : "#8c6244";
        ctx.shadowColor = cp.activated ? "#56e5d5" : "transparent";
        ctx.shadowBlur = cp.activated ? 14 : 0;
        ctx.beginPath();
        ctx.arc(cp.x, cp.y - 26, 7 + Math.sin(t * 4) * 1.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;
      }

      // Objectives (Ancient Symbols / Sun Relics)
      const objectives = platformManager.objectives || [];
      for (const obj of objectives) {
        if (obj.collected) continue;
        const bobY = obj.y + Math.sin(t * 3 + obj.x * 0.01) * 5;
        ctx.save();
        ctx.translate(obj.x, bobY);
        ctx.rotate(t * 1.4);
        ctx.fillStyle = "#f4c86a";
        ctx.shadowColor = "#f4c86a";
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.moveTo(0, -14);
        ctx.lineTo(11, 0);
        ctx.lineTo(0, 14);
        ctx.lineTo(-11, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Exit Portal
      const exit = platformManager.exit;
      if (exit) {
        const isOpen = platformManager.areAllObjectivesCollected();
        const collectedCount = objectives.filter((o) => o.collected).length;
        ctx.fillStyle = "#4b3022";
        ctx.fillRect(exit.x - 26, exit.y - 72, 52, 72);
        ctx.fillStyle = isOpen ? "rgba(86, 229, 213, 0.78)" : "rgba(40, 22, 16, 0.85)";
        ctx.shadowColor = isOpen ? "#56e5d5" : "transparent";
        ctx.shadowBlur = isOpen ? 20 : 0;
        ctx.beginPath();
        ctx.roundRect(exit.x - 18, exit.y - 62, 36, 62, [18, 18, 0, 0]);
        ctx.fill();

        ctx.shadowBlur = 0;
        ctx.fillStyle = isOpen ? "#56e5d5" : "#cbb18b";
        ctx.font = "600 12px Georgia, serif";
        ctx.textAlign = "center";
        ctx.fillText(
          isOpen ? "EXIT" : `${collectedCount}/${objectives.length} RELICS`,
          exit.x,
          exit.y - 80
        );
      }

      ctx.restore();
    }

    _drawLevelComplete(ctx, stateManager, level) {
      ctx.save();
      ctx.fillStyle = "rgba(8, 5, 4, 0.7)";
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.textAlign = "center";
      ctx.fillStyle = this.config.palette.obeliskGold;
      ctx.font = "700 44px Georgia, serif";
      ctx.fillText("CHAMBER UNLOCKED", this.width * 0.5, this.height * 0.30);

      ctx.fillStyle = this.config.palette.uiText;
      ctx.font = "italic 22px Georgia, serif";
      ctx.fillText(`Completed Level ${level.id}: ${level.name}`, this.width * 0.5, this.height * 0.37);

      ctx.fillStyle = this.config.palette.uiMuted;
      ctx.font = "18px Georgia, serif";
      ctx.fillText(
        `Time: ${stateManager.levelTime.toFixed(1)}s   |   Score: ${stateManager.score}`,
        this.width * 0.5,
        this.height * 0.43
      );
      ctx.restore();

      const btnW = 240;
      const btnH = 44;
      const btnX = this.width * 0.5 - btnW * 0.5;
      const hasNext = stateManager.currentLevelIndex + 1 < this.config.levels.length;
      if (hasNext) {
        this._drawButton(ctx, "continue_level", btnX, this.height * 0.50, btnW, btnH, "CONTINUE", "continue");
      }
      this._drawButton(ctx, "replay_level", btnX, this.height * 0.59, btnW, btnH, "REPLAY", "replay");
      this._drawButton(ctx, "complete_menu", btnX, this.height * 0.68, btnW, btnH, "MAIN MENU", "main_menu");
    }

    _drawPlatforms(ctx, platformManager) {
      const tiles = platformManager
        ? [...platformManager.tiles.filter((t) => t.state !== "collapsed"), ...(platformManager.movingPlatforms || [])]
        : this.config.platforms || [];
      ctx.save();
      for (const plat of tiles) {
        if (plat.state === "collapsed") continue;

        const drawX = plat.x + (plat.shakeX || 0);
        const drawY = plat.y + (plat.shakeY || 0);

        if (plat.blocked) {
          ctx.save();
          ctx.globalAlpha = 0.35;
          ctx.strokeStyle = "#ff9d5c";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 6]);
          ctx.strokeRect(drawX, drawY, plat.w, plat.h);
          ctx.fillStyle = "#ff9d5c";
          ctx.font = "600 11px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText("LOCKED — ACTIVATE OBELISK NETWORK", drawX + plat.w * 0.5, drawY - 8);
          ctx.restore();
          continue;
        }

        if (plat.isGround) {
          const groundGrad = ctx.createLinearGradient(0, drawY, 0, drawY + plat.h);
          groundGrad.addColorStop(0, "#b86f3e");
          groundGrad.addColorStop(0.2, "#8c4e2a");
          groundGrad.addColorStop(1, "#4e2816");
          ctx.fillStyle = groundGrad;
          ctx.fillRect(drawX, drawY, plat.w, plat.h);

          ctx.fillStyle = "#e6a468";
          ctx.fillRect(drawX, drawY, plat.w, 4);
        } else {
          const isUnstable =
            plat.type === "unstable" ||
            plat.type === "unstable_warning" ||
            plat.type === "unstable_linked";
          const isWarning = plat.type === "unstable_warning";
          const isLinked = plat.type === "unstable_linked";

          const platGrad = ctx.createLinearGradient(drawX, drawY, drawX, drawY + plat.h);
          if (isLinked) {
            platGrad.addColorStop(0, "#b85c42");
            platGrad.addColorStop(1, "#5c2618");
          } else if (isWarning) {
            platGrad.addColorStop(0, "#d98f45");
            platGrad.addColorStop(1, "#703c19");
          } else if (isUnstable) {
            platGrad.addColorStop(0, "#c97942");
            platGrad.addColorStop(1, "#69351c");
          } else {
            platGrad.addColorStop(0, "#d49257");
            platGrad.addColorStop(1, "#7c4727");
          }
          ctx.fillStyle = platGrad;
          ctx.beginPath();
          ctx.roundRect(drawX, drawY, plat.w, plat.h, 5);
          ctx.fill();

          ctx.strokeStyle = isLinked
            ? "rgba(255, 110, 82, 0.65)"
            : isUnstable
            ? "rgba(255, 165, 92, 0.55)"
            : "rgba(244, 200, 106, 0.45)";
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = "rgba(255, 226, 173, 0.35)";
          ctx.fillRect(drawX + 6, drawY + 2, plat.w - 12, 3);

          // Safe / Unsafe boarding indicator on moving platforms
          if (plat.type === "moving" && platformManager) {
            const linkedGear = (platformManager.gears || []).find((g) => g.id === plat.gearId);
            const isSafe = linkedGear && linkedGear.strobeState === "frozen";
            ctx.save();
            ctx.fillStyle = isSafe ? "#56e5d5" : "#ffd269";
            ctx.font = "600 10px Georgia, serif";
            ctx.textAlign = "center";
            ctx.fillText(isSafe ? "SAFE" : "MOVING", drawX + plat.w * 0.5, drawY - 6);
            ctx.restore();
          }

          // Ancient bridge arch supports
          if (plat.type === "bridge") {
            ctx.fillStyle = "rgba(75, 42, 24, 0.75)";
            ctx.fillRect(drawX + 12, drawY + plat.h, 12, 26);
            ctx.fillRect(drawX + plat.w - 24, drawY + plat.h, 12, 26);
          }

          // Warning signal for unstable_warning tiles
          if (isWarning && plat.state === "cracking") {
            ctx.fillStyle = "#ffd269";
            ctx.font = "700 14px Georgia, serif";
            ctx.textAlign = "center";
            ctx.fillText(`! ${plat.countdown.toFixed(1)}s`, drawX + plat.w * 0.5, drawY - 8);
          }

          // Progressive cracking animation on all unstable tiles
          if (isUnstable && plat.state === "cracking") {
            const progress = 1 - plat.countdown / 2.0;
            ctx.strokeStyle = `rgba(38, 16, 8, ${0.45 + progress * 0.55})`;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(drawX + plat.w * 0.25, drawY + 2);
            ctx.lineTo(drawX + plat.w * 0.32, drawY + plat.h * (0.4 + progress * 0.55));
            ctx.moveTo(drawX + plat.w * 0.65, drawY + 2);
            ctx.lineTo(drawX + plat.w * 0.58, drawY + plat.h * (0.45 + progress * 0.5));
            if (progress > 0.45) {
              ctx.moveTo(drawX + plat.w * 0.45, drawY + plat.h - 2);
              ctx.lineTo(drawX + plat.w * 0.48, drawY + plat.h * (0.6 - progress * 0.4));
            }
            ctx.stroke();
          }
        }
      }

      // Sandstone collapse dust particles
      if (platformManager && platformManager.dustParticles) {
        for (const d of platformManager.dustParticles) {
          ctx.globalAlpha = Math.max(0, d.life);
          ctx.fillStyle = "#e3a86b";
          ctx.beginPath();
          ctx.arc(d.x, d.y, d.radius, 0, Math.PI * 2);
          ctx.fill();
        }
        // Unsafe hazard ring on active rotating gear obstacles
        if (gear.isObstacle && gear.strobeState === "rotating") {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 92, 68, 0.55)";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(gear.x, gear.y, r + 9, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#ff785c";
          ctx.font = "600 10px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText("UNSAFE", gear.x, gear.y - r - 14);
          ctx.restore();
        }

        // Wind-driven speed indicator on active gears
        if (gear.strobeState === "rotating" && gear.windMultiplier && Math.abs(gear.windMultiplier - 1.0) > 0.08) {
          ctx.save();
          const boosted = gear.windMultiplier > 1.0;
          ctx.fillStyle = boosted ? "#ff9d5c" : "#56e5d5";
          ctx.font = "600 11px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText(`×${gear.windMultiplier.toFixed(1)}`, gear.x, gear.y + r + 18);
          ctx.restore();
        }
      }
      ctx.restore();
    }

    _drawParticles(ctx, windSystem) {
      ctx.save();
      ctx.fillStyle = "#f7d9a8";
      for (const p of this.particles) {
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Atmospheric wind-gust streaks when wind is active
      if (windSystem && windSystem.enabled && windSystem.intensity > 0.35) {
        ctx.strokeStyle = "rgba(247, 217, 168, 0.22)";
        ctx.lineWidth = 1.5;
        const streakLen = 35 + windSystem.intensity * 65;
        for (let i = 0; i < 10; i++) {
          const p = this.particles[i * 5];
          if (!p) continue;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - windSystem.direction * streakLen, p.y + 3);
          ctx.stroke();
        }
        // Unsafe hazard ring on active rotating gear obstacles
        if (gear.isObstacle && gear.strobeState === "rotating") {
          ctx.save();
          ctx.strokeStyle = "rgba(255, 92, 68, 0.55)";
          ctx.lineWidth = 1.8;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.arc(gear.x, gear.y, r + 9, 0, Math.PI * 2);
          ctx.stroke();

          ctx.fillStyle = "#ff785c";
          ctx.font = "600 10px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText("UNSAFE", gear.x, gear.y - r - 14);
          ctx.restore();
        }

        // Wind-driven speed indicator on active gears
        if (gear.strobeState === "rotating" && gear.windMultiplier && Math.abs(gear.windMultiplier - 1.0) > 0.08) {
          ctx.save();
          const boosted = gear.windMultiplier > 1.0;
          ctx.fillStyle = boosted ? "#ff9d5c" : "#56e5d5";
          ctx.font = "600 11px Georgia, serif";
          ctx.textAlign = "center";
          ctx.fillText(`×${gear.windMultiplier.toFixed(1)}`, gear.x, gear.y + r + 18);
          ctx.restore();
        }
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

    _drawUI(ctx, stateManager, windSystem = null) {
      const { GameState } = global.ObeliskGame;
      const level = stateManager.currentLevel;
      this.buttons = [];

      if (stateManager.current === GameState.TITLE) {
        this._drawMainMenu(ctx);
      } else if (stateManager.current === GameState.LEVEL_SELECT) {
        this._drawLevelSelect(ctx, stateManager);
      } else if (stateManager.current === GameState.SETTINGS) {
        this._drawSettings(ctx, stateManager);
      } else if (stateManager.current === GameState.INSTRUCTIONS) {
        this._drawInstructions(ctx);
      } else if (stateManager.current === GameState.PLAYING) {
        this._drawHud(ctx, stateManager, level, windSystem);
      } else if (stateManager.current === GameState.PAUSED) {
        this._drawHud(ctx, stateManager, level, windSystem);
        this._drawPauseMenu(ctx, level);
      } else if (stateManager.current === GameState.LEVEL_COMPLETE) {
        this._drawLevelComplete(ctx, stateManager, level);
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

    _registerButton(id, x, y, w, h, label, action) {
      this.buttons.push({ id, x, y, w, h, label, action });
    }

    _drawButton(ctx, id, x, y, w, h, label, action) {
      this._registerButton(id, x, y, w, h, label, action);
      const isHovered = this.hoveredButtonId === id;

      ctx.save();
      ctx.fillStyle = isHovered ? "rgba(244, 200, 106, 0.22)" : "rgba(20, 12, 9, 0.76)";
      ctx.strokeStyle = isHovered ? this.config.palette.obeliskGold : "rgba(244, 200, 106, 0.45)";
      ctx.lineWidth = isHovered ? 2 : 1.2;

      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isHovered ? "#fff5d6" : this.config.palette.uiText;
      ctx.font = "600 18px Georgia, serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(label, x + w * 0.5, y + h * 0.5 + 1);
      ctx.restore();
    }

    _drawMainMenu(ctx) {
      ctx.save();
      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0, 0, 0, 0.8)";
      ctx.shadowBlur = 22;

      ctx.fillStyle = this.config.palette.obeliskGold;
      ctx.font = "700 54px Georgia, serif";
      ctx.fillText(this.config.title, this.width * 0.5, this.height * 0.24);

      ctx.fillStyle = this.config.palette.uiMuted;
      ctx.font = "italic 22px Georgia, serif";
      ctx.fillText(this.config.subtitle, this.width * 0.5, this.height * 0.31);
      ctx.restore();

      const btnW = 280;
      const btnH = 48;
      const btnX = this.width * 0.5 - btnW * 0.5;
      const startY = this.height * 0.40;
      const gap = 62;

      this._drawButton(ctx, "play", btnX, startY, btnW, btnH, "PLAY", "play");
      this._drawButton(ctx, "levels", btnX, startY + gap, btnW, btnH, "LEVEL SELECTION", "levels");
      this._drawButton(ctx, "settings", btnX, startY + gap * 2, btnW, btnH, "SETTINGS", "settings");
      this._drawButton(ctx, "instructions", btnX, startY + gap * 3, btnW, btnH, "INSTRUCTIONS", "instructions");
    }

    _drawLevelSelect(ctx, stateManager) {
      ctx.save();
      ctx.fillStyle = "rgba(12, 8, 6, 0.72)";
      ctx.fillRect(140, 86, this.width - 280, this.height - 172);
      ctx.strokeStyle = "rgba(244, 200, 106, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(140, 86, this.width - 280, this.height - 172);

      ctx.textAlign = "center";
      ctx.fillStyle = this.config.palette.obeliskGold;
      ctx.font = "700 34px Georgia, serif";
      ctx.fillText("SELECT A CHAMBER", this.width * 0.5, 142);
      ctx.restore();

      const levels = this.config.levels;
      const cardW = 360;
      const cardH = 54;
      const startY = 180;
      const gap = 68;

      levels.forEach((lvl, idx) => {
        const x = this.width * 0.5 - cardW * 0.5;
        const y = startY + idx * gap;
        const unlocked = idx <= stateManager.unlockedLevelIndex;
        const label = unlocked ? `Level ${lvl.id}: ${lvl.name}` : `Level ${lvl.id}: ${lvl.name} [LOCKED]`;
        this._drawButton(ctx, `level_${idx}`, x, y, cardW, cardH, label, unlocked ? `start_level_${idx}` : "locked");
      });

      this._drawButton(ctx, "back_levels", this.width * 0.5 - 110, 545, 220, 44, "BACK TO MENU", "back");
    }

    _drawSettings(ctx, stateManager) {
      ctx.save();
      ctx.fillStyle = "rgba(12, 8, 6, 0.76)";
      ctx.fillRect(240, 120, this.width - 480, this.height - 240);
      ctx.strokeStyle = "rgba(244, 200, 106, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(240, 120, this.width - 480, this.height - 240);

      ctx.textAlign = "center";
      ctx.fillStyle = this.config.palette.obeliskGold;
      ctx.font = "700 34px Georgia, serif";
      ctx.fillText("SETTINGS", this.width * 0.5, 180);
      ctx.restore();

      const sandLabel =
        stateManager.settings.sandIntensity === 0.5
          ? "Sandstorm Intensity: Low"
          : stateManager.settings.sandIntensity === 1.5
          ? "Sandstorm Intensity: High"
          : "Sandstorm Intensity: Normal";
      const glowLabel = `Obelisk Rune Glow: ${stateManager.settings.runeGlow ? "ON" : "OFF"}`;

      this._drawButton(ctx, "toggle_sand", this.width * 0.5 - 190, 240, 380, 52, sandLabel, "toggle_sand");
      this._drawButton(ctx, "toggle_glow", this.width * 0.5 - 190, 315, 380, 52, glowLabel, "toggle_glow");
      this._drawButton(ctx, "back_settings", this.width * 0.5 - 110, 480, 220, 44, "BACK TO MENU", "back");
    }

    _drawInstructions(ctx) {
      ctx.save();
      ctx.fillStyle = "rgba(12, 8, 6, 0.78)";
      ctx.fillRect(200, 110, this.width - 400, this.height - 220);
      ctx.strokeStyle = "rgba(244, 200, 106, 0.4)";
      ctx.lineWidth = 1.5;
      ctx.strokeRect(200, 110, this.width - 400, this.height - 220);

      ctx.textAlign = "center";
      ctx.fillStyle = this.config.palette.obeliskGold;
      ctx.font = "700 34px Georgia, serif";
      ctx.fillText("INSTRUCTIONS", this.width * 0.5, 170);

      ctx.fillStyle = this.config.palette.uiText;
      ctx.font = "19px Georgia, serif";
      const lines = [
        "Journey across five ancient desert chambers to awaken the Obelisk.",
        "Watch your Health and Timer while gathering relics for Score.",
        "Controls:  [P] or [ESC] to Pause / Resume",
        "Use the on-screen Pause button anytime during gameplay.",
        "Press [R] to retry if swallowed by the sands.",
      ];
      lines.forEach((line, i) => {
        ctx.fillText(line, this.width * 0.5, 245 + i * 44);
      });
      ctx.restore();

      this._drawButton(ctx, "back_instructions", this.width * 0.5 - 110, 515, 220, 44, "BACK TO MENU", "back");
    }

    _drawHud(ctx, stateManager, level, windSystem = null) {
      ctx.save();
      const hudWidth = windSystem && windSystem.enabled ? 710 : 540;
      ctx.fillStyle = this.config.palette.uiPanel;
      ctx.fillRect(24, 20, hudWidth, 68);
      ctx.strokeStyle = "rgba(244, 200, 106, 0.35)";
      ctx.lineWidth = 1;
      ctx.strokeRect(24, 20, hudWidth, 68);

      // Level & Timer
      ctx.fillStyle = this.config.palette.uiText;
      ctx.font = "600 16px Georgia, serif";
      ctx.fillText(
        `LEVEL ${level.id}/${this.config.levels.length} — ${level.name.toUpperCase()}`,
        40,
        44
      );

      // Health bar
      const hpRatio = Math.max(0, Math.min(1, stateManager.health / stateManager.maxHealth));
      ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
      ctx.fillRect(40, 56, 170, 14);
      ctx.fillStyle = hpRatio > 0.35 ? "#56e5d5" : "#e97542";
      ctx.fillRect(40, 56, 170 * hpRatio, 14);
      ctx.strokeStyle = "rgba(244, 200, 106, 0.45)";
      ctx.strokeRect(40, 56, 170, 14);

      ctx.fillStyle = this.config.palette.uiMuted;
      ctx.font = "14px Georgia, serif";
      ctx.fillText(`HP ${stateManager.health}/${stateManager.maxHealth}`, 222, 68);
      ctx.fillText(`SCORE: ${stateManager.score}`, 332, 68);
      ctx.fillText(`TIME: ${stateManager.levelTime.toFixed(1)}s`, 445, 68);

      if (windSystem && windSystem.enabled) {
        const arrow = windSystem.direction >= 0 ? "→" : "←";
        const label = windSystem.getLabel();
        ctx.fillStyle = label === "STRONG" ? "#ff9d5c" : label === "MODERATE" ? "#f4c86a" : "#56e5d5";
        ctx.font = "600 14px Georgia, serif";
        ctx.fillText(`WIND: ${arrow} ${label}`, 565, 68);
      }
      ctx.restore();

      // Pause button
      this._drawButton(ctx, "hud_pause", this.width - 144, 24, 118, 42, "PAUSE", "pause");
    }

    _drawPauseMenu(ctx, level) {
      ctx.save();
      ctx.fillStyle = "rgba(8, 5, 4, 0.62)";
      ctx.fillRect(0, 0, this.width, this.height);

      ctx.textAlign = "center";
      ctx.fillStyle = this.config.palette.obeliskGold;
      ctx.font = "700 44px Georgia, serif";
      ctx.fillText("PAUSED", this.width * 0.5, this.height * 0.30);

      ctx.fillStyle = this.config.palette.uiMuted;
      ctx.font = "italic 20px Georgia, serif";
      ctx.fillText(`Level ${level.id}: ${level.name}`, this.width * 0.5, this.height * 0.36);
      ctx.restore();

      const btnW = 240;
      const btnH = 46;
      const btnX = this.width * 0.5 - btnW * 0.5;
      this._drawButton(ctx, "resume", btnX, this.height * 0.44, btnW, btnH, "RESUME", "resume");
      this._drawButton(ctx, "restart", btnX, this.height * 0.53, btnW, btnH, "RESTART LEVEL", "restart");
      this._drawButton(ctx, "main_menu", btnX, this.height * 0.62, btnW, btnH, "MAIN MENU", "main_menu");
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
