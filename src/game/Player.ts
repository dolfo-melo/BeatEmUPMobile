import { STAGE_WIDTH, STAGE_HEIGHT } from './viewport';

import { Entity } from './Entity';
import { EntityState } from '../types';
import { SpriteManager } from './SpriteManager';

/**
 * SECTION: PLAYER CLASS
 * Summary: Specialized entity that handles user input and unique abilities.
 * Uses sprite sheet animations for visual rendering.
 * Includes the "Chaos Pulse" special attack which is a high-damage radial blast.
 */
export class Player extends Entity {
  specialUnlocked: boolean = false;
  specialCooldownTimer: number = 0;
  readonly SPECIAL_COOLDOWN_MAX = 60 * 15; // 15 seconds at 60fps

  isChargingSpecial: boolean = false;
  specialChargeTimer: number = 0;
  readonly SPECIAL_CHARGE_MAX = 45;

  specialAttackActive: boolean = false;
  specialAttackRadius: number = 0;
  specialActiveTimer: number = 0;
  readonly SPECIAL_ACTIVE_MAX = 60;
  readonly MAX_SPECIAL_RADIUS = 250;

  constructor(x: number, y: number) {
    super(x, y, 100);
    this.speed = 6.5;

    // Initialize sprite system
    this.spriteManager = new SpriteManager();
    this.spriteScale = 1.2;

    // Register sprite sheets — all new sprites are 10 frames, 1280x128 (10 cols × 1 row, 128×128 each)
    this.spriteManager.register('running', {
      path: '/sprite/player/playerOneRunning.png',
      frameCount: 20,
      columns: 20,
      rows: 1,
      offsetY: 3,
    });
    this.spriteManager.register('jab', {
      path: '/sprite/player/playerOneJab.png',
      frameCount: 20,
      columns: 20,
      rows: 1,
      offsetY: 3,
    });
    this.spriteManager.register('straight', {
      path: '/sprite/player/playerOneStraight.png',
      frameCount: 20,
      columns: 20,
      rows: 1,
      offsetY: 3,
    });
    this.spriteManager.register('special', {
      path: '/sprite/player/playerOneSpecial.png',
      frameCount: 20,
      columns: 20,
      rows: 1,
      offsetY: 3,
    });
    this.spriteManager.register('idle', {
      path: '/sprite/player/playerOneIdle.png',
      frameCount: 20,
      columns: 20,
      rows: 1,
      offsetY: 3,
    });
    this.spriteManager.register('death', {
      path: '/sprite/player/playerOneDeath.png',
      frameCount: 20,
      columns: 20,
      rows: 1,
      offsetY: 3,
    });

    // Map EntityStates to sprite keys with 20-frame overrides for fluidity
    this.spriteStateMap.set(EntityState.IDLE, { spriteKey: 'idle', frameCount: 20, speed: 2 });
    this.spriteStateMap.set(EntityState.WALKING, { spriteKey: 'running', frameCount: 20, speed: 1.5 });
    this.spriteStateMap.set(EntityState.ATTACKING_JAB, { spriteKey: 'jab', frameCount: 20, speed: 1.2, activeFrames: [6, 7, 8, 9, 10] });
    this.spriteStateMap.set(EntityState.ATTACKING_STRAIGHT, { spriteKey: 'straight', frameCount: 20, speed: 1.2, activeFrames: [8, 9, 10, 11, 12, 13] });
    this.spriteStateMap.set(EntityState.DODGING, { spriteKey: 'running', frameCount: 20, speed: 1.5 });
    this.spriteStateMap.set(EntityState.HIT, { spriteKey: 'idle', frameCount: 20, speed: 2 });
    this.spriteStateMap.set(EntityState.DEAD, { spriteKey: 'death', frameCount: 20, speed: 4 });
    this.spriteStateMap.set(EntityState.WINDING_UP, { spriteKey: 'special', frameCount: 20, speed: 2 });
  }

  /**
   * SECTION: UPDATE LOGIC
   * Summary: Manages the lifecycle of the special attack: 
   * Charging (Telegraph) -> Active (Damage) -> Cooldown.
   * @param timeScale - Global time multiplier for slow-motion effects.
   */
  update(timeScale: number = 1.0) {
    if (this.isChargingSpecial) {
      // Keep the special animation playing during charge
      if (this.state !== EntityState.WINDING_UP) {
        this.setState(EntityState.WINDING_UP);
      }
      this.specialChargeTimer -= timeScale;
      if (this.specialChargeTimer <= 0) {
        this.isChargingSpecial = false;
        this.specialAttackActive = true;
        this.specialAttackRadius = 0;
        this.specialActiveTimer = this.SPECIAL_ACTIVE_MAX;
      }
    } else if (this.specialAttackActive) {
      // Keep the special animation playing during blast
      if (this.state !== EntityState.WINDING_UP) {
        this.setState(EntityState.WINDING_UP);
      }
      // Radial expansion of the damage zone
      this.specialAttackRadius += (this.MAX_SPECIAL_RADIUS / (this.SPECIAL_ACTIVE_MAX / 1.5)) * timeScale;
      if (this.specialAttackRadius > this.MAX_SPECIAL_RADIUS) this.specialAttackRadius = this.MAX_SPECIAL_RADIUS;

      this.specialActiveTimer -= timeScale;
      if (this.specialActiveTimer <= 0) {
        this.specialAttackActive = false;
        this.specialAttackRadius = 0;
      }
    }

    super.update(timeScale);
    if (this.specialCooldownTimer > 0) {
      this.specialCooldownTimer -= timeScale;
      if (this.specialCooldownTimer < 0) this.specialCooldownTimer = 0;
    }
  }

  /**
   * SECTION: INPUT HANDLING
   * Summary: Maps keys to movements and combat actions.
   */
  handleInput(keys: Set<string>, onSpecial: () => void) {
    // Prevent movement while stunned, dead, or channeling special
    if (this.state === EntityState.HIT || this.state === EntityState.DEAD || this.isChargingSpecial || this.specialAttackActive) return;

    // Trigger Special [E]
    if (keys.has('KeyE') && this.specialUnlocked && this.specialCooldownTimer <= 0) {
      this.isChargingSpecial = true;
      this.specialChargeTimer = this.SPECIAL_CHARGE_MAX;
      this.setState(EntityState.WINDING_UP);
      this.specialCooldownTimer = this.SPECIAL_COOLDOWN_MAX;
      
      // BUFF: Heal 8% of max HP
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * 0.08);
      // BUFF: Intangibility/Invincibility for the entire duration of the special
      this.invincibleTimer = this.SPECIAL_CHARGE_MAX + this.SPECIAL_ACTIVE_MAX;

      onSpecial();
      return;
    }

    // Trigger Dodge [L]
    if (keys.has('KeyL') && this.state !== EntityState.DODGING) {
      this.setState(EntityState.DODGING);
      this.invincibleTimer = 35;
      return;
    }

    if (this.state === EntityState.DODGING) {
      this.x += this.facing * this.speed * 2.8;
      return;
    }

    // Attack inputs
    const isAttacking = this.state === EntityState.ATTACKING_JAB || this.state === EntityState.ATTACKING_STRAIGHT;
    if (!isAttacking) {
      if (keys.has('KeyJ')) {
        this.setState(EntityState.ATTACKING_JAB);
        return;
      } else if (keys.has('KeyK')) {
        this.setState(EntityState.ATTACKING_STRAIGHT);
        return;
      }
    }

    // Directional Movement
    let dx = 0;
    let dy = 0;
    if (keys.has('KeyW')) dy -= 1;
    if (keys.has('KeyS')) dy += 1;
    if (keys.has('KeyA')) dx -= 1;
    if (keys.has('KeyD')) dx += 1;

    if (dx !== 0 || dy !== 0) {
      if (dx !== 0 && !isAttacking) this.facing = dx > 0 ? 1 : -1;
      const length = Math.sqrt(dx * dx + dy * dy);
      this.x += (dx / length) * this.speed;
      this.y += (dy / length) * this.speed;

      if (!isAttacking) {
        this.setState(EntityState.WALKING);
      }
    } else {
      if (!isAttacking) {
        this.setState(EntityState.IDLE);
      }
    }
  }

  /**
   * SECTION: RENDERING
   * Summary: Adds visual effects for special attacks including 
   * a preview zone during charging with growth effect, and a 
   * premium multi-layered blast wave with particles and runes.
   * The character itself is rendered via sprite sheets (handled by Entity.draw).
   */
  draw(ctx: CanvasRenderingContext2D) {
    const t = Date.now();
    const cx = this.x;
    const cy = this.y - 30; // Center of effects (character center)


    // ── CHARGING PHASE: Telegraph + Energy Build-up ──
    if (this.isChargingSpecial) {
      const chargeProgress = 1 - (this.specialChargeTimer / this.SPECIAL_CHARGE_MAX);

      // Pulsing outer boundary (area preview)
      const pulse = Math.abs(Math.sin(t / 80)) * 15;
      ctx.save();
      ctx.strokeStyle = `rgba(168, 85, 247, ${0.2 + chargeProgress * 0.3})`;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2 + chargeProgress * 2;
      ctx.beginPath();
      ctx.arc(cx, this.y, this.MAX_SPECIAL_RADIUS + pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();

      // Inner energy orb growing with charge
      const orbRadius = 20 + chargeProgress * 35;
      const orbGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, orbRadius);
      orbGrad.addColorStop(0, `rgba(255, 255, 255, ${0.6 + chargeProgress * 0.4})`);
      orbGrad.addColorStop(0.4, `rgba(200, 140, 255, ${0.4 + chargeProgress * 0.3})`);
      orbGrad.addColorStop(1, `rgba(168, 85, 247, 0)`);
      ctx.fillStyle = orbGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, orbRadius, 0, Math.PI * 2);
      ctx.fill();

      // Energy particles spiraling inward
      const particleCount = Math.floor(6 + chargeProgress * 10);
      for (let i = 0; i < particleCount; i++) {
        const angle = (t / 500 + i * (Math.PI * 2 / particleCount)) % (Math.PI * 2);
        const dist = (1 - chargeProgress) * this.MAX_SPECIAL_RADIUS * 0.8 + Math.sin(t / 200 + i) * 20;
        const px = cx + Math.cos(angle) * dist;
        const py = cy + Math.sin(angle) * dist * 0.6; // Elliptical for perspective
        const size = 2 + Math.random() * 3;
        ctx.fillStyle = `rgba(${200 + Math.random() * 55}, ${130 + Math.random() * 60}, 255, ${0.4 + chargeProgress * 0.5})`;
        ctx.beginPath();
        ctx.arc(px, py, size, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rotating rune circles
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t / 800);
      ctx.strokeStyle = `rgba(168, 85, 247, ${0.2 + chargeProgress * 0.4})`;
      ctx.lineWidth = 1.5;
      const runeRadius = 60 + chargeProgress * 20;
      ctx.beginPath();
      ctx.arc(0, 0, runeRadius, 0, Math.PI * 2);
      ctx.stroke();
      // Rune ticks
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * (runeRadius - 6), Math.sin(a) * (runeRadius - 6));
        ctx.lineTo(Math.cos(a) * (runeRadius + 6), Math.sin(a) * (runeRadius + 6));
        ctx.stroke();
      }
      ctx.restore();

      // Counter-rotating inner ring
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-t / 600);
      ctx.strokeStyle = `rgba(255, 200, 255, ${0.15 + chargeProgress * 0.25})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(0, 0, 35 + chargeProgress * 10, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Ground glow pulse
      ctx.fillStyle = `rgba(168, 85, 247, ${0.05 + chargeProgress * 0.1})`;
      ctx.beginPath();
      ctx.ellipse(cx, this.y, 80 + chargeProgress * 40, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // ── ACTIVE BLAST PHASE: Premium Shockwave ──
    if (this.specialAttackActive) {
      const progress = 1 - (this.specialActiveTimer / this.SPECIAL_ACTIVE_MAX);
      const opacity = Math.max(0, 1 - progress * 1.2);
      const radius = this.specialAttackRadius;

      // Ground distortion ring (elliptical, perspective-appropriate)
      const groundOpacity = opacity * 0.3;
      ctx.fillStyle = `rgba(100, 50, 180, ${groundOpacity})`;
      ctx.beginPath();
      ctx.ellipse(cx, this.y, radius * 0.9, radius * 0.15, 0, 0, Math.PI * 2);
      ctx.fill();

      // Multi-layer radial gradient (core → mid → edge)
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      grad.addColorStop(0, `rgba(255, 255, 255, ${opacity * 0.5})`);
      grad.addColorStop(0.15, `rgba(220, 180, 255, ${opacity * 0.6})`);
      grad.addColorStop(0.4, `rgba(168, 85, 247, ${opacity * 0.35})`);
      grad.addColorStop(0.7, `rgba(120, 50, 200, ${opacity * 0.15})`);
      grad.addColorStop(1, 'rgba(80, 20, 160, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Primary shockwave ring
      ctx.strokeStyle = `rgba(255, 255, 255, ${opacity * 0.9})`;
      ctx.lineWidth = 3 + (1 - progress) * 3;
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.stroke();

      // Secondary inner ring (trailing)
      if (radius > 40) {
        const innerRadius = radius * 0.65;
        ctx.strokeStyle = `rgba(200, 150, 255, ${opacity * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Tertiary ripple ring
      if (radius > 80) {
        const outerRadius = radius * 0.85;
        ctx.strokeStyle = `rgba(168, 85, 247, ${opacity * 0.3})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 8]);
        ctx.beginPath();
        ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Energy sparks along the shockwave edge
      const sparkCount = Math.floor(12 + progress * 8);
      for (let i = 0; i < sparkCount; i++) {
        const angle = (t / 300 + i * (Math.PI * 2 / sparkCount)) % (Math.PI * 2);
        const sparkDist = radius + (Math.random() - 0.5) * 20;
        const sx = cx + Math.cos(angle) * sparkDist;
        const sy = cy + Math.sin(angle) * sparkDist;
        const sparkSize = 1 + Math.random() * 2.5;
        ctx.fillStyle = `rgba(255, ${200 + Math.random() * 55}, 255, ${opacity * (0.3 + Math.random() * 0.5)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, sparkSize, 0, Math.PI * 2);
        ctx.fill();
      }

      // Flash burst on initial frames
      if (progress < 0.1) {
        const flashOpacity = (1 - progress / 0.1) * 0.4;
        ctx.fillStyle = `rgba(255, 255, 255, ${flashOpacity})`;
        ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
      }
    }

    // Render the character (sprite or procedural fallback via Entity.draw)
    super.draw(ctx);
  }

  protected getColor(): string {
    if (this.isChargingSpecial) return '#ffffff';
    return '#3b82f6';
  }
}
