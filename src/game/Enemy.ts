import { STAGE_WIDTH, ACTOR_MARGIN, SPAWN_MARGIN, FLOOR_TOP, FLOOR_BOTTOM } from './viewport';

import { Entity } from './Entity';
import { EntityState, Rect } from '../types';
import { SpriteManager } from './SpriteManager';

interface Projectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

/**
 * SECTION: ENEMY CLASS
 * Summary: AI controlled entity with state-machine behaviors. 
 * Includes specialized Boss logic for Phase 3 and Phase 5.
 */
export class Enemy extends Entity {
  private target: Entity | null = null;
  private aiTick: number = 0;
  private color: string;
  isBoss: boolean = false;

  private windupTimer: number = 0;
  private nextAttackType: EntityState = EntityState.ATTACKING_JAB;
  private dodgeCooldown: number = 0;

  // Boss Phase 3 Special (Blast)
  private blastCooldown: number = 0;
  private isChargingBlast: boolean = false;
  private blastChargeTimer: number = 0;
  public blastActive: boolean = false;
  public blastRadius: number = 0;
  readonly MAX_BLAST_RADIUS = 180;

  // Boss Phase 5 Special (Void Orbs)
  public projectiles: Projectile[] = [];
  private projectileCooldown: number = 0;
  private isCastingProjectiles: boolean = false;
  private castTimer: number = 0;
  public attackDamage: number = 6;

  constructor(x: number, y: number, color: string = '#ef4444', isBoss: boolean = false, hp: number = 30, scale: number = 1) {
    super(x, y, hp);
    // INCREASED SPEED: (1.5 + Math.random() * 2) -> (2.5 + Math.random() * 2)
    this.speed = (2.5 + Math.random() * 2) * (isBoss ? 0.7 : 1);
    this.color = color;
    this.isBoss = isBoss;
    this.scale = scale;

    // Setup sprite rendering for bosses
    if (isBoss) {
      this.spriteManager = new SpriteManager();

      if (hp >= 400) {
        // BossTwo (Phase 5) — Specialized Crusher Crab
        // Using dedicated 10-frame sprite sheets (1280x128)
        this.spriteScale = 2;

        this.spriteManager.register('bossTwo_idle', {
          path: '/sprite/bossTwo/bossTwoRunning.png',
          frameCount: 10,
          columns: 10,
          rows: 1,
          startFrame: 0,
          offsetY: 0,
        });
        this.spriteManager.register('bossTwo_walk', {
          path: '/sprite/bossTwo/bossTwoRunning.png',
          frameCount: 10,
          columns: 10,
          rows: 1,
          startFrame: 0,
          offsetY: 0,
        });
        this.spriteManager.register('bossTwo_attack', {
          path: '/sprite/bossTwo/bossTwoAttack.png',
          frameCount: 10,
          columns: 10,
          rows: 1,
          startFrame: 0,
          offsetY: 0,
        });
        this.spriteManager.register('bossTwo_special', {
          path: '/sprite/bossTwo/bossTwoSpecial.png',
          frameCount: 10,
          columns: 10,
          rows: 1,
          startFrame: 0,
          offsetY: 0,
        });
        this.spriteManager.register('bossTwo_death', {
          path: '/sprite/bossTwo/bossTwoSpecialTwo.png',
          frameCount: 10,
          columns: 10,
          rows: 1,
          startFrame: 0,
          offsetY: 0,
        });

        this.spriteStateMap.set(EntityState.IDLE, { spriteKey: 'bossTwo_idle' });
        this.spriteStateMap.set(EntityState.WALKING, { spriteKey: 'bossTwo_walk' });
        this.spriteStateMap.set(EntityState.ATTACKING_JAB, { spriteKey: 'bossTwo_attack' });
        this.spriteStateMap.set(EntityState.ATTACKING_STRAIGHT, { spriteKey: 'bossTwo_attack' });
        this.spriteStateMap.set(EntityState.WINDING_UP, { spriteKey: 'bossTwo_special' });
        this.spriteStateMap.set(EntityState.DODGING, { spriteKey: 'bossTwo_walk' });
        this.spriteStateMap.set(EntityState.HIT, { spriteKey: 'bossTwo_idle' });
        this.spriteStateMap.set(EntityState.DEAD, { spriteKey: 'bossTwo_death' });
      } else {
        // BossOne (Phase 3) — New High-Resolution 20-frame Sprite Sheets
        // Optimized for 60fps fluidity with custom speed overrides.
        this.spriteScale = 1.5;

        this.spriteManager.register('bossOne_running', {
          path: '/sprite/bossOne/bossOneRunning.png',
          frameCount: 20,
          columns: 20,
          rows: 1,
          startFrame: 0,
          offsetY: 0,
        });
        this.spriteManager.register('bossOne_death', {
          path: '/sprite/bossOne/bossOneDeath.png',
          frameCount: 20,
          columns: 20,
          rows: 1,
          startFrame: 0,
          offsetY: 0,
        });
        this.spriteManager.register('bossOne_attack', {
          path: '/sprite/bossOne/bossOneAttack.png',
          frameCount: 20,
          columns: 20,
          rows: 1,
          startFrame: 0,
          offsetY: 0,
        });
        this.spriteManager.register('bossOne_special', {
          path: '/sprite/bossOne/bossOneSpecial.png',
          frameCount: 20,
          columns: 20,
          rows: 1,
          startFrame: 0,
          offsetY: 0,
        });

        // Mapping states to 20-frame animations with increased speeds for a premium feel
        this.spriteStateMap.set(EntityState.IDLE, { spriteKey: 'bossOne_running', frameCount: 20, speed: 4 });
        this.spriteStateMap.set(EntityState.WALKING, { spriteKey: 'bossOne_running', frameCount: 20, speed: 1.5 });
        this.spriteStateMap.set(EntityState.DODGING, { spriteKey: 'bossOne_running', frameCount: 20, speed: 1.5 });
        // Scale active frames for Jab/Straight to match 20-frame timing (roughly double the frame indices)
        this.spriteStateMap.set(EntityState.ATTACKING_JAB, { spriteKey: 'bossOne_attack', frameCount: 20, speed: 1.5, activeFrames: [6, 7, 8, 9, 10] });
        this.spriteStateMap.set(EntityState.ATTACKING_STRAIGHT, { spriteKey: 'bossOne_attack', frameCount: 20, speed: 1.5, activeFrames: [8, 9, 10, 11, 12, 13] });
        this.spriteStateMap.set(EntityState.WINDING_UP, { spriteKey: 'bossOne_special', frameCount: 20, speed: 2 });
        this.spriteStateMap.set(EntityState.HIT, { spriteKey: 'bossOne_running', frameCount: 20, speed: 2 });
        this.spriteStateMap.set(EntityState.DEAD, { spriteKey: 'bossOne_death', frameCount: 20, speed: 4 });
      }
    } else if (this.color === '#a855f7') {
      // Enemy Two (Purple) — Initialize sprite system
      this.spriteManager = new SpriteManager();
      this.spriteScale = 1.2;

      this.spriteManager.register('enemieTwo_running', {
        path: '/sprite/enemieTwo/enemieTwoRunning.png',
        frameCount: 10,
        columns: 10,
        rows: 1,
        startFrame: 0,
        offsetY: 0,
      });
      this.spriteManager.register('enemieTwo_death', {
        path: '/sprite/enemieTwo/enemieTwoDeath.png',
        frameCount: 10,
        columns: 10,
        rows: 1,
        startFrame: 0,
        offsetY: 0,
      });

      this.spriteStateMap.set(EntityState.IDLE, { spriteKey: 'enemieTwo_running' });
      this.spriteStateMap.set(EntityState.WALKING, { spriteKey: 'enemieTwo_running' });
      this.spriteStateMap.set(EntityState.ATTACKING_JAB, { spriteKey: 'enemieTwo_running' });
      this.spriteStateMap.set(EntityState.ATTACKING_STRAIGHT, { spriteKey: 'enemieTwo_running' });
      this.spriteStateMap.set(EntityState.WINDING_UP, { spriteKey: 'enemieTwo_running' });
      this.spriteStateMap.set(EntityState.DODGING, { spriteKey: 'enemieTwo_running' });
      this.spriteStateMap.set(EntityState.HIT, { spriteKey: 'enemieTwo_running' });
      this.spriteStateMap.set(EntityState.DEAD, { spriteKey: 'enemieTwo_death' });
    } else {
      // Enemy One (Red) — 20-frame sprite sheets
      this.spriteManager = new SpriteManager();
      this.spriteScale = 1.2;

      this.spriteManager.register('enemieOne_running', {
        path: '/sprite/enemieOne/EnemieOneRunning.png',
        frameCount: 20,
        columns: 20,
        rows: 1,
        startFrame: 0,
        offsetY: 0,
      });
      this.spriteManager.register('enemieOne_jab', {
        path: '/sprite/enemieOne/enemieOneJab.png',
        frameCount: 20,
        columns: 20,
        rows: 1,
        startFrame: 0,
        offsetY: 0,
      });
      this.spriteManager.register('enemieOne_straight', {
        path: '/sprite/enemieOne/enemieOneStraight.png',
        frameCount: 20,
        columns: 20,
        rows: 1,
        startFrame: 0,
        offsetY: 0,
      });
      this.spriteManager.register('enemieOne_death', {
        path: '/sprite/enemieOne/EnemieOneDeath.png',
        frameCount: 20,
        columns: 20,
        rows: 1,
        startFrame: 0,
        offsetY: 0,
      });

      // Speed tuning: idle loops slowly, attacks are snappy, death lingers
      this.spriteStateMap.set(EntityState.IDLE,              { spriteKey: 'enemieOne_running',  frameCount: 20, speed: 3 });
      this.spriteStateMap.set(EntityState.WALKING,           { spriteKey: 'enemieOne_running',  frameCount: 20, speed: 2.5 });
      this.spriteStateMap.set(EntityState.ATTACKING_JAB,     { spriteKey: 'enemieOne_jab',      frameCount: 20, speed: 1.2, activeFrames: [6, 7, 8, 9, 10] });
      this.spriteStateMap.set(EntityState.ATTACKING_STRAIGHT,{ spriteKey: 'enemieOne_straight', frameCount: 20, speed: 1.0, activeFrames: [8, 9, 10, 11, 12] });
      this.spriteStateMap.set(EntityState.WINDING_UP,        { spriteKey: 'enemieOne_running',  frameCount: 20, speed: 1.5 });
      this.spriteStateMap.set(EntityState.DODGING,           { spriteKey: 'enemieOne_running',  frameCount: 20, speed: 1.8 });
      this.spriteStateMap.set(EntityState.HIT,               { spriteKey: 'enemieOne_running',  frameCount: 20, speed: 2 });
      this.spriteStateMap.set(EntityState.DEAD,              { spriteKey: 'enemieOne_death',    frameCount: 20, speed: 3 });
    }
  }

  setTarget(entity: Entity) {
    this.target = entity;
  }

  /**
   * SECTION: AI BRAIN
   * Summary: Decides when to move, attack, or trigger special abilities based on 
   * distance to player and internal cooldowns.
   * @param timeScale - Global time multiplier for slow-motion effects.
   */
  updateAI(timeScale: number = 1.0) {
    if (!this.target || this.state === EntityState.HIT || this.state === EntityState.DEAD || this.state === EntityState.DODGING) return;
    if (this.state === EntityState.ATTACKING_JAB || this.state === EntityState.ATTACKING_STRAIGHT || this.state === EntityState.WINDING_UP || this.isChargingBlast || this.blastActive || this.isCastingProjectiles) return;

    this.aiTick += timeScale;
    const dx = this.target.x - this.x;
    const dy = this.target.y - this.y;
    const dist = Math.sqrt(dx * dx + dy * dy);

    this.facing = dx > 0 ? 1 : -1;

    // Boss Ability: Projectiles (Phase 5)
    if (this.isBoss && this.maxHp >= 300 && this.projectileCooldown <= 0 && dist > 150) {
      if (Math.random() < 0.01 * timeScale) {
        this.isCastingProjectiles = true;
        this.castTimer = 90;
        this.setState(EntityState.WINDING_UP);
        return;
      }
    }

    // Boss Ability: Blast (Phase 3/5)
    if (this.isBoss && this.blastCooldown <= 0 && dist < 180) {
      if (Math.random() < 0.02 * timeScale) {
        this.isChargingBlast = true;
        this.blastChargeTimer = 60;
        this.setState(EntityState.WINDING_UP);
        return;
      }
    }

    // Basic Combat Chase
    if (dist > 80 * this.scale) {
      this.setState(EntityState.WALKING);
      this.x += (dx / dist) * this.speed * timeScale;
      this.y += (dy / dist) * this.speed * timeScale;
    } else {
      this.setState(EntityState.IDLE);
      // BossTwo (Phase 5) attacks slower than BossOne (Phase 3)
      const bossInterval = this.maxHp >= 300 ? 35 : 20;
      const interval = this.isBoss ? bossInterval : 40;
      
      if (this.aiTick >= interval) {
        this.aiTick = 0;
        this.nextAttackType = Math.random() > 0.4 ? EntityState.ATTACKING_JAB : EntityState.ATTACKING_STRAIGHT;
        this.setState(EntityState.WINDING_UP);
        this.windupTimer = this.maxHp >= 300 ? 20 : 15;
      }
    }
  }

  /**
   * SECTION: DEFENSIVE LOGIC
   * Summary: Random chance to dodge player attacks when in close proximity.
   */
  tryDodge(): boolean {
    if (this.dodgeCooldown > 0 || this.state === EntityState.DEAD || this.state === EntityState.DODGING) return false;
    if (Math.random() < (this.isBoss ? 0.35 : 0.12)) {
      this.setState(EntityState.DODGING);
      this.stateTimer = 25;
      this.invincibleTimer = 25;
      this.dodgeCooldown = 120;
      return true;
    }
    return false;
  }

  /**
   * SECTION: UPDATE LOGIC
   * Summary: Updates projectiles and internal special attack state timers.
   * @param timeScale - Global time multiplier for slow-motion effects.
   */
  update(timeScale: number = 1.0) {
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= timeScale;

    if (this.state === EntityState.DODGING) {
      this.x += this.facing * (this.speed * 2.8) * timeScale;
    }

    if (this.state === EntityState.WINDING_UP && !this.isChargingBlast && !this.blastActive) {
      this.windupTimer -= timeScale;
      if (this.windupTimer <= 0) this.setState(this.nextAttackType);
    }

    // Handle Blast Cycle
    if (this.isChargingBlast) {
      this.blastChargeTimer -= timeScale;
      if (this.blastChargeTimer <= 0) {
        this.isChargingBlast = false;
        this.blastActive = true;
        this.blastRadius = 0;
        this.blastCooldown = 350;
      }
    }
    if (this.blastActive) {
      // Keep the special animation playing during blast
      if (this.state !== EntityState.WINDING_UP) {
        this.setState(EntityState.WINDING_UP);
      }
      this.blastRadius += ((this.MAX_BLAST_RADIUS * this.scale) / 60) * timeScale;
      if (this.blastRadius > this.MAX_BLAST_RADIUS * this.scale) {
        this.blastActive = false;
        this.blastRadius = 0;
      }
    }
    if (this.blastCooldown > 0) this.blastCooldown -= timeScale;

    // Handle Projectile Cycle
    if (this.isCastingProjectiles) {
      const prevTimer = this.castTimer;
      this.castTimer -= timeScale;
      
      // Emit projectiles at specific intervals
      if (Math.floor(prevTimer / 30) !== Math.floor(this.castTimer / 30) && this.castTimer > 0) {
        const angle = Math.atan2(this.target!.y - this.y, this.target!.x - this.x);
        this.projectiles.push({
          x: this.x,
          y: this.y - 45,
          vx: Math.cos(angle) * 5,
          vy: Math.sin(angle) * 5,
          life: 140
        });
      }
      if (this.castTimer <= 0) {
        this.isCastingProjectiles = false;
        this.projectileCooldown = 500;
      }
    }
    if (this.projectileCooldown > 0) this.projectileCooldown -= timeScale;

    // Move existing projectiles
    this.projectiles.forEach((p, idx) => {
      p.x += p.vx * timeScale;
      p.y += p.vy * timeScale;
      p.life -= timeScale;
      // Slight homing
      if (this.target && p.life > 60) {
        const tx = this.target.x - p.x;
        const ty = (this.target.y - 30) - p.y;
        const dist = Math.sqrt(tx * tx + ty * ty);
        p.vx = (p.vx * Math.pow(0.96, timeScale)) + (tx / dist) * 0.45 * timeScale;
        p.vy = (p.vy * Math.pow(0.96, timeScale)) + (ty / dist) * 0.45 * timeScale;
      }
      if (p.life <= 0) this.projectiles.splice(idx, 1);
    });

    super.update(timeScale);

    // Progressive World Boundary Clamping
    // We allow them to exist slightly off-screen for spawning, but keep them 
    // strictly bounded once they enter the play area.
    if (this.x > 0 && this.x < STAGE_WIDTH) {
      this.x = Math.max(ACTOR_MARGIN, Math.min(STAGE_WIDTH - ACTOR_MARGIN, this.x));
    } else {
      // Soft limits to prevent them from wandering too far even when off-screen
      if (this.x < -SPAWN_MARGIN) this.x = -SPAWN_MARGIN;
      if (this.x > STAGE_WIDTH + SPAWN_MARGIN) this.x = STAGE_WIDTH + SPAWN_MARGIN;
    }
    this.y = Math.max(FLOOR_TOP, Math.min(FLOOR_BOTTOM, this.y));
  }

  /**
   * SECTION: RENDERING
   * Summary: Draws Boss-specific warning indicators and ability visuals.
   */
  draw(ctx: CanvasRenderingContext2D) {
    // Projectile visuals
    this.projectiles.forEach(p => {
      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, 20);
      glow.addColorStop(0, '#f472b6');
      glow.addColorStop(1, 'rgba(244, 114, 182, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    });

    // Special: Blast telegraph and active wave
    if (this.isChargingBlast) {
      // Red ground telegraph circle
      const opacity = Math.abs(Math.sin(Date.now() / 100)) * 0.5;
      ctx.fillStyle = `rgba(239, 68, 68, ${opacity})`;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, this.MAX_BLAST_RADIUS * this.scale, (this.MAX_BLAST_RADIUS * this.scale) * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, this.MAX_BLAST_RADIUS * this.scale, (this.MAX_BLAST_RADIUS * this.scale) * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (this.blastActive) {
      const progress = 1 - (this.blastRadius / (this.MAX_BLAST_RADIUS * this.scale));
      ctx.strokeStyle = `rgba(255, 255, 0, ${progress})`;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.ellipse(this.x, this.y, this.blastRadius, this.blastRadius * 0.4, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Warning UI & Special Animation Selection
    if (this.isChargingBlast || this.isCastingProjectiles) {
      ctx.save();
      ctx.translate(Math.sin(Date.now() / 20) * 4, 0); // Shake boss

      // Use a different sprite sheet for the second special (Void Orbs)
      const originalMap = this.spriteStateMap.get(this.state);
      if (!this.renderOverride && this.isCastingProjectiles && this.spriteManager && this.spriteManager.isReady('bossTwo_death')) {
        // Shadow
        const s = this.scale;
        const shadowW = this.width * s * 0.5;
        ctx.fillStyle = 'rgba(0,0,0,0.2)';
        ctx.beginPath();
        ctx.ellipse(this.x, this.y, shadowW, 5 * s, 0, 0, Math.PI * 2);
        ctx.fill();

        // Draw the special two animation (leveraging the registered death sheet)
        this.spriteManager.drawFrame(
          ctx, 'bossTwo_death', this.currentFrame,
          this.x, this.y, this.facing, this.spriteScale, 1
        );
      } else {
        super.draw(ctx);
      }

      ctx.restore();

      ctx.fillStyle = '#ff0000';
      ctx.font = 'bold 12px "Press Start 2P"';
      ctx.textAlign = 'center';
      ctx.fillText('WARNING!', this.x, this.y - this.height * this.scale - 40);
      return;
    }

    super.draw(ctx);
  }

  takeDamage(amount: number, knockbackDir: number = 0) {
    const wasAlive = this.hp > 0;
    const result = super.takeDamage(amount, knockbackDir);

    // For bosses, ensure they stay on screen for 2s (120 frames) during death animation
    if (this.isBoss && wasAlive && this.hp <= 0) {
      this.stateTimer = 120;
    }

    return result;
  }

  protected getColor(): string {
    return this.color;
  }
}
