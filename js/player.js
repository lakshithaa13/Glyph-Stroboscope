(function (global) {
  "use strict";

  class Player {
    constructor(config) {
      this.config = config;
      this.w = config.player.width;
      this.h = config.player.height;
      this.reset();
    }

    reset(spawnPoint = null) {
      this.x = spawnPoint ? spawnPoint.x : 120;
      this.y = spawnPoint ? spawnPoint.y : this.config.environment.groundY - this.h;
      this.vx = 0;
      this.vy = 0;
      this.facing = 1; // 1 = right, -1 = left
      this.grounded = true;
      this.standingTile = null;
      this.animState = "idle"; // idle | run | jump | fall
      this.animTime = 0;
      this.jumpBuffered = false;
      this.justJumped = false;
      this.justLanded = false;
    }

    update(dt, input, platforms, gears = [], windForce = 0) {
      const cfg = this.config.player;
      const wasGrounded = this.grounded;
      this.justJumped = false;
      this.justLanded = false;
      this.animTime += dt;

      // Carry player with moving platform
      if (this.grounded && this.standingTile && (this.standingTile.dx || this.standingTile.dy)) {
        this.x += this.standingTile.dx || 0;
        this.y += this.standingTile.dy || 0;
      }

      // Horizontal movement with smooth acceleration & friction
      const moveDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
      if (moveDir !== 0) {
        this.facing = moveDir;
        this.vx += moveDir * cfg.acceleration * dt;
        if (Math.abs(this.vx) > cfg.moveSpeed) {
          this.vx = moveDir * cfg.moveSpeed;
        }
      } else {
        const drop = cfg.friction * dt;
        if (Math.abs(this.vx) <= drop) {
          this.vx = 0;
        } else {
          this.vx -= Math.sign(this.vx) * drop;
        }
      }

      // Apply desert wind force (stronger while airborne)
      if (windForce !== 0) {
        const airFactor = this.grounded ? 0.55 : 1.0;
        this.vx += windForce * airFactor * dt * 2.2;
        this.vx = Math.max(-cfg.moveSpeed * 1.35, Math.min(cfg.moveSpeed * 1.35, this.vx));
      }

      // Jump (only when standing on a valid platform)
      if (input.jump && this.grounded) {
        this.vy = cfg.jumpVelocity;
        this.grounded = false;
        this.standingTile = null;
        this.justJumped = true;
      }

      // Gravity
      this.vy = Math.min(this.vy + cfg.gravity * dt, cfg.maxFallSpeed);

      // Horizontal move & collision
      this.x += this.vx * dt;
      this._clampToScreen();
      for (const plat of platforms) {
        if (this._overlaps(plat)) {
          if (this.vx > 0) {
            this.x = plat.x - this.w;
          } else if (this.vx < 0) {
            this.x = plat.x + plat.w;
          }
          this.vx = 0;
        }
      }

      // Vertical move & collision
      this.y += this.vy * dt;
      this.grounded = false;
      this.standingTile = null;
      for (const plat of platforms) {
        if (this._overlaps(plat)) {
          if (this.vy > 0) {
            this.y = plat.y - this.h;
            this.vy = 0;
            this.grounded = true;
            this.standingTile = plat;
          } else if (this.vy < 0) {
            this.y = plat.y + plat.h;
            this.vy = 0;
          }
        }
      }

      // Gear circular collision & mechanical push
      this._resolveGearCollisions(gears, dt);

      if (!wasGrounded && this.grounded) {
        this.justLanded = true;
      }

      // Animation state
      if (!this.grounded) {
        this.animState = this.vy < 0 ? "jump" : "fall";
      } else if (Math.abs(this.vx) > 20) {
        this.animState = "run";
      } else {
        this.animState = "idle";
      }
    }

    _resolveGearCollisions(gears, dt) {
      if (!gears || gears.length === 0) return;
      for (const gear of gears) {
        const closestX = Math.max(this.x, Math.min(gear.x, this.x + this.w));
        const closestY = Math.max(this.y, Math.min(gear.y, this.y + this.h));
        const dx = closestX - gear.x;
        const dy = closestY - gear.y;
        const distSq = dx * dx + dy * dy;
        const hitRadius = gear.radius + 4;

        if (distSq < hitRadius * hitRadius) {
          const dist = Math.sqrt(distSq) || 0.001;
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = hitRadius - dist;

          this.x += nx * overlap;
          this.y += ny * overlap;

          // Mechanical tangential push from gear rotation
          const tangentX = -ny * gear.speed * gear.radius * 0.45;
          this.vx += tangentX * dt * 8;
          if (ny < -0.5) {
            this.vy = Math.min(this.vy, 0);
            this.grounded = true;
          }
        }
      }
      this._clampToScreen();
    }

    hasFallen() {
      return this.y > this.config.canvas.height + 40;
    }

    _clampToScreen() {
      const maxX = this.config.canvas.width - this.w;
      if (this.x < 0) {
        this.x = 0;
        this.vx = 0;
      } else if (this.x > maxX) {
        this.x = maxX;
        this.vx = 0;
      }
      if (this.y < 0) {
        this.y = 0;
        this.vy = 0;
      }
    }

    _overlaps(rect) {
      return (
        this.x < rect.x + rect.w &&
        this.x + this.w > rect.x &&
        this.y < rect.y + rect.h &&
        this.y + this.h > rect.y
      );
    }

    render(ctx) {
      const cx = this.x + this.w * 0.5;
      const bottomY = this.y + this.h;

      ctx.save();
      ctx.translate(cx, bottomY);
      ctx.scale(this.facing, 1);

      // Ground shadow
      if (this.grounded) {
        ctx.fillStyle = "rgba(18, 9, 5, 0.35)";
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      const t = this.animTime;
      let bob = 0;
      let lean = 0;
      let legSwing = 0;
      let armSwing = 0;
      let scarfWave = Math.sin(t * 5) * 4;

      if (this.animState === "idle") {
        bob = Math.sin(t * 2.6) * 1.6;
      } else if (this.animState === "run") {
        bob = Math.abs(Math.sin(t * 11)) * -4;
        lean = 0.14;
        legSwing = Math.sin(t * 11) * 11;
        armSwing = -Math.sin(t * 11) * 9;
        scarfWave = Math.sin(t * 12) * 7 - 5;
      } else if (this.animState === "jump") {
        bob = -3;
        lean = 0.08;
        legSwing = -6;
        armSwing = -10;
        scarfWave = 8;
      } else if (this.animState === "fall") {
        bob = 2;
        lean = -0.06;
        legSwing = 5;
        armSwing = 10;
        scarfWave = -10;
      }

      ctx.translate(0, bob);
      ctx.rotate(lean);

      // Flowing desert scarf
      ctx.strokeStyle = "#d95d39";
      ctx.lineWidth = 6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-4, -44);
      ctx.quadraticCurveTo(-18, -42 + scarfWave * 0.5, -28, -36 + scarfWave);
      ctx.stroke();

      // Back leg
      ctx.strokeStyle = "#2d1d16";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(-3, -20);
      ctx.lineTo(-4 - legSwing * 0.6, -2);
      ctx.stroke();

      // Front leg
      ctx.strokeStyle = "#452c20";
      ctx.beginPath();
      ctx.moveTo(3, -20);
      ctx.lineTo(4 + legSwing * 0.6, -2);
      ctx.stroke();

      // Tunic / torso
      const tunicGrad = ctx.createLinearGradient(0, -48, 0, -18);
      tunicGrad.addColorStop(0, "#e6c79c");
      tunicGrad.addColorStop(1, "#a87a4f");
      ctx.fillStyle = tunicGrad;
      ctx.beginPath();
      ctx.roundRect(-10, -46, 20, 28, 6);
      ctx.fill();

      // Golden sash
      ctx.fillStyle = "#f4c86a";
      ctx.fillRect(-10, -28, 20, 4);

      // Front arm
      ctx.strokeStyle = "#d6b082";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(2, -41);
      ctx.lineTo(6 + armSwing * 0.5, -24);
      ctx.stroke();

      // Head & desert hood
      ctx.fillStyle = "#3a251c";
      ctx.beginPath();
      ctx.arc(0, -54, 10, 0, Math.PI * 2);
      ctx.fill();

      // Hood highlight & glowing eyes
      ctx.fillStyle = "#c98b55";
      ctx.beginPath();
      ctx.arc(2, -54, 7.5, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.fill();

      ctx.fillStyle = "#56e5d5";
      ctx.beginPath();
      ctx.arc(5, -55, 1.7, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  global.ObeliskGame = global.ObeliskGame || {};
  global.ObeliskGame.Player = Player;
})(window);
