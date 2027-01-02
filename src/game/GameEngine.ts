import { STAGE_WIDTH, STAGE_HEIGHT, ACTOR_MARGIN, SPAWN_MARGIN, FLOOR_TOP, FLOOR_BOTTOM, coverCrop } from './viewport';

import { Player } from './Player';
import { Enemy } from './Enemy';
import { EntityState, GameStats, PHASE_TARGETS, Rect } from '../types';
import { audioManager } from './AudioManager';
import { FightFeedback, STORY_SOUNDS } from '../story/FightFeedback';
import { drawStoryFighter, preloadStoryArt } from '../story/StoryFighterArt';
import {arcadeArtScale} from '../duel/roster';
import type { FighterId } from '../duel/roster';
import {arcadeArena} from './arenas';
import type { Entity } from './Entity';

/**
 * SECTION: GAME ENGINE
 * Summary: The heart of the application. Manages the main game loop, 
 * coordinate boundaries, enemy spawning, and collision detection.
 */
export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private player: Player;
  private feedback=new FightFeedback();
  private attachArt(entity:Entity,kind:FighterId){
    if(this.remix)entity.renderOverride=ctx=>drawStoryFighter(ctx,entity,kind,true,true,false,undefined,arcadeArtScale(kind,entity.scale),this.canvas.width);
  }
  private hit(attacker:Entity,target:Entity,damage:number,hero:boolean){
    if(this.remix)this.feedback.hit(attacker,target,damage,hero);
    else audioManager.playHit();
  }
  private enemies: Enemy[] = [];
  private keys: Set<string> = new Set();
  private touchKeys = new Set<string>();
  private touchTaps = new Set<string>();
  private accumulator = 0;
  private lastStats: GameStats | null = null;

  public setTouchKeys(keys: Iterable<string>) {
    const next = new Set(keys);
    for (const action of ['KeyJ','KeyK','KeyL','KeyE']) {
      if (next.has(action) && !this.touchKeys.has(action)) this.touchTaps.add(action);
    }
    this.touchKeys = next;
  }
  private clearInput = () => { this.keys.clear(); this.touchKeys.clear(); this.touchTaps.clear(); };
  public pause() { if (!this.isPaused && !this.isGameOver && !this.isVictory) this.togglePause(); }
  private onVisibility = () => { if (document.hidden) { this.clearInput(); this.pause(); this.accumulator = 0; } };
  private statsCallback: (stats: GameStats) => void;
  
  private chaos: number = 0;
  private phase: number = 1;
  private streak: number = 0; 
  private multiplier: number = 1;
  
  private isRunning: boolean = true;
  private isPaused: boolean = false;
  private animationFrameId: number = 0;
  private isGameOver: boolean = false;
  private isVictory: boolean = false;

  // Death animation fade-in timer
  private deathFadeActive: boolean = false;
  private deathFadeTimer: number = 0;
  private readonly DEATH_FADE_DURATION: number = 180; // exactly 3 seconds at 60fps
  
  // Victory animation fade-in timer
  private victoryFadeActive: boolean = false;
  private victoryFadeTimer: number = 0;
  private readonly VICTORY_FADE_DURATION: number = 180; // 3 seconds
  
  private isTransitioning: boolean = false;
  private bossSequenceActive: boolean = false;
  private bossSpawnedForCurrentPhase: boolean = false;

  private hitstopTimer: number = 0;    // Legacy freeze-frame
  private slowMoTimer: number = 0;     // Cinematic time-dilation
  private timeScale: number = 1.0;     // Global speed multiplier
  private gameStartTimer: number = 420; // 7 seconds (cinematic intro)
  private bossIntroTimer: number = 0;   // 2 seconds when boss appears
  private currentBoss: Enemy | null = null;

  // Delta time for frame-rate independent movement
  private lastFrameTime: number = 0;
  private deltaTime: number = 1; // normalized: 1.0 = 60fps

  // Visual decorations
  private clouds: {x: number, y: number, s: number}[] = [];
  private palms: {x: number, scale: number}[] = [];

  // Phase background images
  private backgroundImages: Map<number, HTMLImageElement> = new Map();

  constructor(canvas: HTMLCanvasElement, onStatsUpdate: (stats: GameStats) => void, private remix=false) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) throw new Error("Could not get canvas context");
    this.ctx = context;
    this.statsCallback = onStatsUpdate;

    // Initialize player at a starting ground position
    this.player = new Player(100, 450);
    if(this.remix){preloadStoryArt();audioManager.preloadSfx(STORY_SOUNDS);this.attachArt(this.player,'hero');}
    this.spawnEnemies();

    // Preload phase background images
    for(let phase=1;phase<=5;phase++){
      const img=new Image();
      const path=arcadeArena(phase,this.remix).path;
      if(this.remix)img.onerror=()=>{img.onerror=null;img.src=arcadeArena(phase,false).path;};
      img.src=path;
      this.backgroundImages.set(phase,img);
    }

    // Setup decorative background elements
    for(let i=0; i<10; i++) {
        this.clouds.push({ x: Math.random() * STAGE_WIDTH, y: 30 + Math.random() * 120, s: 0.1 + Math.random() * 0.4 });
        this.palms.push({ x: i * 120 + Math.random() * 60, scale: 0.8 + Math.random() * 0.4 });
    }

    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearInput);
    document.addEventListener('visibilitychange', this.onVisibility);
    this.loop();
  }

  private handleKeyDown = (e: KeyboardEvent) => {
    if (e.code === 'KeyP' || e.code === 'Escape') { if (!e.repeat) this.togglePause(); return; }
    if (!this.isPaused) this.keys.add(e.code);
  };

  private handleKeyUp = (e: KeyboardEvent) => this.keys.delete(e.code);

  public togglePause() {
    if (this.isGameOver || this.isVictory) return;
    this.isPaused = !this.isPaused;
    this.clearInput();
    this.updateStats();
  }

  /**
   * SECTION: SPAWNING LOGIC
   * Summary: Ensures the world is populated. Enforces a rule of exactly 5 enemies 
   * in high-difficulty phases or boss fights to maintain chaos.
   */
  private spawnEnemies() {
    if (this.isTransitioning || this.bossSequenceActive || this.isVictory) return;
    const count = this.phase >= 3 ? 5 : 2 + this.phase;
    for (let i = 0; i < count; i++) {
      this.spawnReplacement();
    }
  }

  private spawnBoss(hp: number, scale: number) {
    this.bossSequenceActive = true;
    this.bossSpawnedForCurrentPhase = true;
    this.bossIntroTimer = 120; // Start 2-second grand entrance
    
    // Clear old enemies for the grand entrance
    this.enemies = this.enemies.filter(e => e.state === EntityState.DEAD);
    const boss = new Enemy(this.canvas.width + 120, 450, '#fde68a', true, hp, scale);
    this.attachArt(boss,hp>=400?'crab':'boss1');
    boss.setTarget(this.player);
    this.enemies.push(boss);
    this.currentBoss = boss;
    
    // Spawn up to 5 total entities including the boss
    while(this.enemies.filter(e => e.state !== EntityState.DEAD).length < 5) {
        this.spawnReplacement();
    }
  }

  /**
   * SECTION: PHYSICS & COMBAT UPDATE
   * Summary: Checks for player/enemy collisions, handles attack hits, 
   * and processes state transitions between game phases.
   */
  private update() {
    if (this.isGameOver || this.isVictory || this.isPaused) return;

    if(this.remix)this.feedback.tick();
    if (this.gameStartTimer > 0) {
      this.gameStartTimer--;
      this.updateStats();
      return;
    }

    // Time Dilation Logic
    if (this.slowMoTimer > 0) {
      this.slowMoTimer--;
      this.timeScale = 0.1; // 90% slow motion
    } else {
      this.timeScale = 1.0;
    }

    if (this.bossIntroTimer > 0) {
      this.bossIntroTimer--;
      this.updateStats();
      return;
    }

    // Death fade-in: keep updating entities but count down to game over
    if (this.deathFadeActive) {
      this.deathFadeTimer++;
      // Let the player entity keep animating during the fade
      this.player.update(this.timeScale * this.deltaTime);
      this.enemies.forEach(e => e.update(this.timeScale * this.deltaTime));
      // Report stats every frame so defeat music triggers immediately (hp=0)
      if (this.deathFadeTimer >= this.DEATH_FADE_DURATION) {
        this.isGameOver = true;
      }
      this.updateStats();
      return;
    }

    // Victory fade-in: similar to death but golden
    if (this.victoryFadeActive) {
      this.victoryFadeTimer++;
      this.player.update(this.timeScale * this.deltaTime);
      this.enemies.forEach(e => e.update(this.timeScale * this.deltaTime));
      if (this.victoryFadeTimer >= this.VICTORY_FADE_DURATION) {
        this.isVictory = true;
      }
      this.updateStats();
      return;
    }

    // Hitstop provides impact feedback by briefly freezing the update
    if (this.hitstopTimer > 0) {
      this.hitstopTimer--;
      // We still run update(0) to allow shader effects/bloom to tick but position to stay frozen if needed
      // Actually, we've replaced this with slow-mo, so we can phase this out or use it for "heavy" freezes
      return; 
    }

    this.player.handleInput(new Set([...this.keys, ...this.touchKeys, ...this.touchTaps]), () => audioManager.playSFX(200, 'sawtooth', 0.5));
    this.touchTaps.clear();
    // Player.handleInput doesn't take timeScale yet, but physics in Entity.update will handle it

    if (this.player.hp <= 0 && !this.deathFadeActive) {
      this.deathFadeActive = true;
      this.deathFadeTimer = 0;
      this.player.setState(EntityState.DEAD);
      return;
    }

    // Progression logic
    const target = PHASE_TARGETS[this.phase - 1] || 99999;
    if (this.chaos >= target && !this.bossSpawnedForCurrentPhase && !this.isTransitioning) {
        if (this.phase === 3) this.spawnBoss(200, 2);
        else if (this.phase === 5) this.spawnBoss(400, 2.5);
        else this.isTransitioning = true;
    }

    // Handle screen transition (The 'GO' arrow phase)
    if (this.isTransitioning && this.enemies.filter(e => e.state !== EntityState.DEAD).length === 0) {
        if (this.player.x > this.canvas.width - 40) {
            this.phase++;
            this.player.x = 20;
            this.isTransitioning = false;
            this.bossSpawnedForCurrentPhase = false;
            this.player.hp = Math.min(this.player.maxHp, this.player.hp + 50); 
            this.spawnEnemies();
        }
    }

    // Ground boundaries in the shared widescreen coordinate space
    this.player.x = Math.max(ACTOR_MARGIN, Math.min(this.isTransitioning ? STAGE_WIDTH + 50 : STAGE_WIDTH - ACTOR_MARGIN, this.player.x));
    const floorTop=arcadeArena(this.phase,this.remix).floorTop;
    this.player.y = Math.max(floorTop, Math.min(FLOOR_BOTTOM, this.player.y));
    this.player.update(this.timeScale * this.deltaTime);
    if(this.remix)this.player.y=Math.max(floorTop,Math.min(FLOOR_BOTTOM,this.player.y));

    if(this.remix)this.feedback.observe(this.player,true);
    // Player Combat Collision (Normal Attacks)
    const pAttack = this.player.getAttackHitbox();
    if (pAttack) {
      this.enemies.forEach(enemy => {
        if (enemy.state !== EntityState.DEAD && this.checkCollision(pAttack, enemy.getHitbox())) {
          if (!enemy.tryDodge()) {
            const dmg = this.player.state === EntityState.ATTACKING_JAB ? 9 : 18;
            if (enemy.takeDamage(dmg, this.player.facing)) {
              this.hit(this.player,enemy,dmg,true);
              this.slowMoTimer = 6; // Brief cinematic slowdown on hit
              this.streak++;
            }
          }
        }
      });
    }

    // Player Special Collision (Radial Blast)
    if (this.player.specialAttackActive) {
      this.enemies.forEach(enemy => {
        if (enemy.state !== EntityState.DEAD) {
          const dist = Math.sqrt(Math.pow(enemy.x - this.player.x, 2) + Math.pow(enemy.y - this.player.y, 2));
          if (dist < this.player.specialAttackRadius) {
            // INCREASED DAMAGE: 12 -> 15 (approx 20% buff)
            if (enemy.takeDamage(15, enemy.x > this.player.x ? 1 : -1)) {
              this.hit(this.player,enemy,15,true);
              this.slowMoTimer = 10; // Heavier slow-mo for special attacks
            }
          }
        }
      });
    }

    // Enemy AI & Combat Update
    this.enemies.forEach((enemy, idx) => {
      enemy.updateAI(this.timeScale * this.deltaTime); 
      enemy.update(this.timeScale * this.deltaTime);
      if(this.remix)enemy.y=Math.max(floorTop,Math.min(FLOOR_BOTTOM,enemy.y));

      if(this.remix)this.feedback.observe(enemy,false);
      const eAttack = enemy.getAttackHitbox();
      if (eAttack && this.checkCollision(eAttack, this.player.getHitbox())) {
        if (this.player.takeDamage(enemy.attackDamage, enemy.facing)) {
          this.hit(enemy,this.player,enemy.attackDamage,false);
          this.slowMoTimer = 8; // Slow-mo when player gets hit too!
          this.streak = 0;
        }
      }

      // BOSS SPECIAL COLLISION (PHASE 3: BLAST)
      if (enemy.isBoss && enemy.blastActive) {
        const dist = Math.sqrt(Math.pow(this.player.x - enemy.x, 2) + Math.pow(this.player.y - enemy.y, 2));
        if (dist < enemy.blastRadius && this.player.state !== EntityState.DODGING) {
            const hit=this.player.takeDamage(10, this.player.x > enemy.x ? 1 : -1);
            if(hit||!this.remix)this.hit(enemy,this.player,10,false);
        }
      }

      // BOSS SPECIAL COLLISION (PHASE 5: VOID PROJECTILES)
      enemy.projectiles.forEach((p, pIdx) => {
          const pDist = Math.sqrt(Math.pow(this.player.x - p.x, 2) + Math.pow((this.player.y - 30) - p.y, 2));
          if (pDist < 25 && this.player.state !== EntityState.DODGING) {
              const hit=this.player.takeDamage(15, p.vx > 0 ? 1 : -1);
              enemy.projectiles.splice(pIdx, 1);
              if(hit||!this.remix)this.hit(enemy,this.player,15,false);
          }
      });

      // Cleanup dead enemies and update chaos score
      if (enemy.state === EntityState.DEAD && enemy.stateTimer <= 0) {
        this.chaos += (enemy.isBoss ? 750 : 20) * this.multiplier;
        if (enemy.isBoss) {
            this.bossSequenceActive = false;
            this.currentBoss = null;
            if (this.phase === 3) { this.player.specialUnlocked = true; this.isTransitioning = true; }
            else if (this.phase === 5) {
                this.victoryFadeActive = true;
                this.victoryFadeTimer = 0;
            }
        }
        this.enemies.splice(idx, 1);
        
        // Ensure 5 enemies stay active in high phases
        const activeCount = this.enemies.filter(e => e.state !== EntityState.DEAD).length;
        const targetCount = this.phase >= 3 ? 5 : 3;
        if (!this.isTransitioning && !this.isVictory && activeCount < targetCount) {
            this.spawnReplacement();
        }
      }
    });

    this.multiplier = Math.min(10, 1 + Math.floor(this.streak / 5));
    this.updateStats();
  }

  private spawnReplacement() {
      const side = Math.random() > 0.5 ? -SPAWN_MARGIN : STAGE_WIDTH + SPAWN_MARGIN;
      
      // Determine enemy type variety
      // EnemieTwo (Purple) starts appearing from Phase 4 alongside EnemieOne
      const canSpawnTwo = this.phase >= 4;
      const isEnemieTwo = canSpawnTwo && Math.random() > 0.5;
      
      const config = {
          color: isEnemieTwo ? '#a855f7' : '#ef4444',
          hp: isEnemieTwo ? 60 : 30,
          scale: isEnemieTwo ? 1.3 : 1.0,
          damage: isEnemieTwo ? 8 : 6
      };

      const floorTop=arcadeArena(this.phase,this.remix).floorTop;
      const enemy = new Enemy(side, floorTop + Math.random() * (FLOOR_BOTTOM - floorTop), config.color, false, config.hp, config.scale);
      this.attachArt(enemy,isEnemieTwo?'rival':'drunk');
      enemy.attackDamage = config.damage;
      enemy.setTarget(this.player);
      this.enemies.push(enemy);
  }

  /**
   * SECTION: RENDERING PIPELINE
   * Summary: Clears the canvas and draws the layers (Sky -> Ground -> Entities -> HUD Hints).
   */
  private draw() {
    this.ctx.clearRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    
    // Background Layer: Phase-specific image (with gradient fallback)
    const bgImg = this.backgroundImages.get(this.phase);
    if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
      const crop = coverCrop(bgImg.naturalWidth, bgImg.naturalHeight);
      this.ctx.drawImage(bgImg, crop.x, crop.y, crop.w, crop.h, 0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    } else {
      const skyGrad = this.ctx.createLinearGradient(0, 0, 0, FLOOR_TOP);
      skyGrad.addColorStop(0, this.phase >= 4 ? '#020617' : '#0369a1');
      skyGrad.addColorStop(1, this.phase >= 4 ? '#1e1b4b' : '#38bdf8');
      this.ctx.fillStyle = skyGrad;
      this.ctx.fillRect(0, 0, STAGE_WIDTH, FLOOR_TOP);
      this.ctx.fillStyle = this.phase >= 4 ? '#1e293b' : '#fde68a';
      this.ctx.fillRect(0, FLOOR_TOP, STAGE_WIDTH, STAGE_HEIGHT - FLOOR_TOP);
      // Environmental Decor (only on procedural fallback)
      this.ctx.fillStyle = 'rgba(255,255,255,0.1)';
      this.clouds.forEach(c => {
        this.ctx.beginPath();
        this.ctx.ellipse(c.x, c.y, 60, 25, 0, 0, Math.PI * 2);
        this.ctx.fill();
        c.x = (c.x + c.s) % (STAGE_WIDTH + 50);
      });
    }

    // Draw all entities sorted by Y coordinate for depth (Z-ordering)
    const ents = [this.player, ...this.enemies].sort((a,b) => a.y - b.y);
    if(this.remix){this.ctx.save();this.feedback.camera(this.ctx);}
    ents.forEach(e => e.draw(this.ctx));
    if(this.remix){this.feedback.drawWorld(this.ctx);this.ctx.restore();this.feedback.drawScreen(this.ctx);}
    
    // Navigation hint when screen is cleared — flashing GO!
    if (this.isTransitioning && this.enemies.filter(e => e.state !== EntityState.DEAD).length === 0) {
        const t = Date.now();
        const flash = Math.sin(t / 150) > 0; // alternate white/red
        const pulse = 1 + Math.sin(t / 200) * 0.15; // size pulse 0.85–1.15
        const fontSize = Math.round(28 * pulse);

        this.ctx.save();
        this.ctx.textAlign = 'center';
        this.ctx.font = `bold ${fontSize}px "Press Start 2P", monospace`;

        // Flashing text color
        this.ctx.fillStyle = flash ? '#ff3333' : '#ffffff';
        this.ctx.fillText('GO!', STAGE_WIDTH - 100, 395);

        // Blinking arrow
        if (Math.sin(t / 300) > 0) {
            this.ctx.font = `bold ${fontSize}px "Press Start 2P", monospace`;
            this.ctx.fillText('>>>', STAGE_WIDTH - 100, 430);
        }

        this.ctx.restore();
    }

    // Death fade-in overlay on canvas (cinematic red/black vignette)
    if (this.deathFadeActive) {
      const progress = Math.min(this.deathFadeTimer / this.DEATH_FADE_DURATION, 1);
      // Ease-in curve for smoother fade
      const easedProgress = progress * progress;

      // Red tint layer
      this.ctx.fillStyle = `rgba(127, 10, 10, ${easedProgress * 0.7})`;
      this.ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

      // Dark vignette from edges
      const vignetteGrad = this.ctx.createRadialGradient(STAGE_WIDTH/2, STAGE_HEIGHT/2, 50, STAGE_WIDTH/2, STAGE_HEIGHT/2, Math.hypot(STAGE_WIDTH, STAGE_HEIGHT)/2);
      vignetteGrad.addColorStop(0, `rgba(0, 0, 0, 0)`);
      vignetteGrad.addColorStop(1, `rgba(0, 0, 0, ${easedProgress * 0.9})`);
      this.ctx.fillStyle = vignetteGrad;
      this.ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

      // Subtle screen shake during early frames
      if (progress < 0.3) {
        const shake = (1 - progress / 0.3) * 4;
        this.ctx.save();
        this.ctx.translate(
          (Math.random() - 0.5) * shake,
          (Math.random() - 0.5) * shake
        );
        this.ctx.restore();
      }
    }

    // Victory fade-in overlay
    if (this.victoryFadeActive) {
      const progress = Math.min(this.victoryFadeTimer / this.VICTORY_FADE_DURATION, 1);
      const easedProgress = progress * progress;

      // Golden tint layer
      this.ctx.fillStyle = `rgba(255, 215, 0, ${easedProgress * 0.4})`;
      this.ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

      // Bright white/gold vignette from center
      const victoryGrad = this.ctx.createRadialGradient(STAGE_WIDTH/2, STAGE_HEIGHT/2, 0, STAGE_WIDTH/2, STAGE_HEIGHT/2, Math.hypot(STAGE_WIDTH, STAGE_HEIGHT)/2);
      victoryGrad.addColorStop(0, `rgba(255, 255, 255, ${easedProgress * 0.2})`);
      victoryGrad.addColorStop(1, `rgba(255, 215, 0, ${easedProgress * 0.6})`);
      this.ctx.fillStyle = victoryGrad;
      this.ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
    }

    // ── TRANSITION OVERLAYS ──
    
    // Initial Start Transition with Fade In/Out
    if (this.gameStartTimer > 0) {
        const totalDuration = 420; // 7s total
        
        // Initial 3s: 100% black background (420 to 240)
        // From 3s to 5s (240 to 120): Fade to transparent
        let bgOpacity = 1.0;
        if (this.gameStartTimer < 240) {
            bgOpacity = Math.max(0, (this.gameStartTimer - 120) / 120);
        }
        
        // Final 1s fade-out for all elements (60 to 0)
        let finalFade = 1.0;
        if (this.gameStartTimer < 60) {
            finalFade = this.gameStartTimer / 60;
        }

        this.ctx.fillStyle = `rgba(0, 0, 0, ${bgOpacity * finalFade})`;
        this.ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
        
        // Sequential Timing Calculations
        // Line 1: Fades in early (0-1.5s -> 420-330)
        let op1 = 1;
        if (this.gameStartTimer > 330) op1 = (totalDuration - this.gameStartTimer) / 90;
        else if (this.gameStartTimer < 60) op1 = this.gameStartTimer / 60;

        // Line 2: Fades in middle (3-4s -> 240-180)
        let op2 = 0;
        if (this.gameStartTimer <= 240) op2 = Math.min(1, (240 - this.gameStartTimer) / 60);
        if (this.gameStartTimer < 60) op2 = this.gameStartTimer / 60;

        // Cinematic Impact Shake when Line 2 completes its fade-in (at 180)
        let sx = 0, sy = 0;
        if (this.gameStartTimer < 190 && this.gameStartTimer > 160) {
            const intensity = (this.gameStartTimer - 160) / 30 * 4;
            sx = (Math.random() - 0.5) * intensity;
            sy = (Math.random() - 0.5) * intensity;
        }

        this.ctx.save();
        this.ctx.translate(STAGE_WIDTH/2 + sx, STAGE_HEIGHT/2 + sy);
        const pulse = 1 + Math.sin(Date.now() / 150) * 0.05;
        this.ctx.scale(pulse, pulse);

        // Line 1: Once upon a time... (Fades in early, fades out with finalFade)
        this.ctx.globalAlpha = op1 * finalFade;
        this.ctx.fillStyle = '#facc15';
        this.ctx.font = 'bold 28px "Press Start 2P", monospace'; // INCREASED FONT SIZE
        this.ctx.textAlign = 'center';
        this.ctx.shadowColor = 'rgba(0,0,0,0.5)';
        this.ctx.shadowBlur = 10;
        this.ctx.fillText('MAIS UM DIA NA...', 0, -35); // Adjusted Y for larger font
        
        // Line 2: ORLA DE ARAMAR (Fades in middle, fades out with finalFade)
        this.ctx.globalAlpha = op2 * finalFade;
        this.ctx.font = 'bold 34px "Press Start 2P", monospace'; // INCREASED FONT SIZE for impact
        this.ctx.fillStyle = '#ffffff'; 
        this.ctx.shadowColor = op2 > 0.8 ? 'rgba(255, 255, 255, 0.6)' : 'transparent';
        this.ctx.shadowBlur = 20;
        this.ctx.fillText('ORLA DE ARAMAR', 0, 35); // Adjusted Y for larger font
        
        this.ctx.restore();
    }

    // Boss Entrance Transition
    if (this.bossIntroTimer > 0) {
        const flash = Math.floor(Date.now() / 100) % 2 === 0;
        this.ctx.fillStyle = flash ? 'rgba(220, 38, 38, 0.3)' : 'rgba(0, 0, 0, 0.5)';
        this.ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
        
        this.ctx.save();
        this.ctx.textAlign = 'center';
        this.ctx.fillStyle = '#ffffff';
        this.ctx.font = 'bold 40px "Press Start 2P", monospace';
        this.ctx.fillText('WARNING!', STAGE_WIDTH/2, STAGE_HEIGHT/2 - 20);
        
        this.ctx.font = 'bold 20px "Press Start 2P", monospace';
        this.ctx.fillStyle = '#f87171';
        this.ctx.fillText('BOSS APPROACHING', STAGE_WIDTH/2, STAGE_HEIGHT/2 + 30);
        this.ctx.restore();
    }
  }

  private loop(timestamp: number = 0) {
    if (!this.isRunning) return;

    // Calculate delta time (normalize to 60fps baseline)
    if (this.lastFrameTime === 0) this.lastFrameTime = timestamp;
    const rawDelta = (timestamp - this.lastFrameTime) / (1000 / 60);
    // Clamp delta to prevent teleporting after tab switch or long pause
    this.accumulator += Math.max(0, Math.min(rawDelta, 3));
    this.deltaTime = 1;
    this.lastFrameTime = timestamp;

    // Fixed 60 Hz simulation; render rate may vary with the device.
    let steps = 0;
    while (this.accumulator >= 1 && steps < 3) { this.update(); this.accumulator -= 1; steps++; }
    this.draw();
    this.animationFrameId = requestAnimationFrame((ts) => this.loop(ts));
  }

  private updateStats() {
    const target = PHASE_TARGETS[this.phase - 1] || 99999;
    const next: GameStats = {
      hp: this.player.hp, maxHp: this.player.maxHp, chaos: this.chaos, multiplier: this.multiplier,
      phase: this.phase, streak: this.streak, targetChaos: target,
      specialCooldown: this.player.specialCooldownTimer / this.player.SPECIAL_COOLDOWN_MAX,
      specialUnlocked: this.player.specialUnlocked, isBossActive: this.bossSequenceActive,
      isVictory: this.isVictory, isVictoryTransition: this.victoryFadeActive, 
      isGameOver: this.isGameOver, isPaused: this.isPaused
    };
    const previous = this.lastStats;
    if (!previous || (Object.keys(next) as (keyof GameStats)[]).some(key => next[key] !== previous[key])) {
      this.lastStats = next;
      this.statsCallback(next);
    }
  }

  private checkCollision(r1: Rect, r2: Rect) {
    return r1.x < r2.x + r2.width && r1.x + r1.width > r2.x && r1.y < r2.y + r2.height && r1.y + r1.height > r2.y;
  }

  public cleanup() {
    this.isRunning = false;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearInput);
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.clearInput();
    cancelAnimationFrame(this.animationFrameId);
  }
}
