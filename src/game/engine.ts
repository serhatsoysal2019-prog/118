import { GameAudio } from './audio';
import { FaceSpritePack, loadHeroFaceSprites } from './faceSprite';
import { createWorld1_1, getTile, isSolidTile, setTile, TILE_SIZE } from './level1_1';
import { renderGame } from './renderer';
import {
  BlockBump,
  BrickParticle,
  CoinPop,
  Enemy,
  Fireball,
  Firework,
  FloatingText,
  FxParticle,
  GameState,
  HudSnapshot,
  InputState,
  Item,
  LevelData,
  Player,
  TileType,
} from './types';

const HIGH_SCORE_KEY = 'klasik_1_1_highscore';
const HAT_KEY = 'klasik_1_1_hat';

// Crisp responsive arcade physics tuned to TILE_SIZE = 48
const GRAVITY_HOLD = 1280;
const GRAVITY_RELEASE = 2900;
const GRAVITY_FALL = 2450;
const JUMP_VELOCITY = -760;
const MAX_WALK_SPEED = 268;
const MAX_RUN_SPEED = 398;
const GROUND_ACCEL = 1950;
const GROUND_FRICTION = 1850;
const AIR_ACCEL = 1350;
const AIR_DRAG = 420;
const MAX_FALL_SPEED = 980;
const SMALL_H = 74;
const SUPER_H = 92;
const PLAYER_W = 34;
const ENEMY_SPEED = 86;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onAvatarReady: (url: string) => void;

  private audio = new GameAudio();
  private facePack: FaceSpritePack;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private time = 0;
  private hitstopTimer = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  private state: GameState = 'TITLE_MENU';
  private level!: LevelData;
  private player!: Player;
  private enemies: Enemy[] = [];
  private items: Item[] = [];
  private fireballs: Fireball[] = [];
  private brickParticles: BrickParticle[] = [];
  private fxParticles: FxParticle[] = [];
  private coinPops: CoinPop[] = [];
  private floatingTexts: FloatingText[] = [];
  private bumps: BlockBump[] = [];
  private fireworks: Firework[] = [];

  private nextId = 1;
  private cameraX = 0;
  private score = 0;
  private highScore = 0;
  private coins = 0;
  private lives = 3;
  private timeLeft = 400;
  private timeBonus = 0;
  private stompCount = 0;
  private hatEnabled = false;
  private flagY = 0;
  private castleFlagOffset = 0;
  private clearSequenceTimer = 0;
  private clearPhase: 'none' | 'slide' | 'walk' | 'fireworks' | 'done' = 'none';
  private lastHudPush = 0;
  private viewW = 1280;
  private viewH = 720;

  private input: InputState = {
    left: false,
    right: false,
    jump: false,
    run: false,
    fire: false,
  };
  private prevJump = false;
  private prevFire = false;
  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onAvatarReady: (url: string) => void
  ) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize 2D canvas context.');
    }
    this.ctx = ctx;
    this.onHudUpdate = onHudUpdate;
    this.onAvatarReady = onAvatarReady;

    try {
      const saved = window.localStorage.getItem(HIGH_SCORE_KEY);
      if (saved) this.highScore = Math.max(0, parseInt(saved, 10) || 0);
      const savedHat = window.localStorage.getItem(HAT_KEY);
      if (savedHat === '1') this.hatEnabled = true;
    } catch {
      // ignore storage errors
    }

    this.facePack = loadHeroFaceSprites((pack) => {
      if (pack.avatarDataUrl) {
        this.onAvatarReady(pack.avatarDataUrl);
      }
    });

    this.resetWorld(true);

    this.keyDownHandler = (e) => this.handleKey(e, true);
    this.keyUpHandler = (e) => this.handleKey(e, false);
    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);

    this.handleResize();
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }
    window.addEventListener('resize', this.boundResize);

    this.pushHud(true);
    this.lastTimestamp = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private boundResize = () => this.handleResize();

  public handleResize(): void {
    const parent = this.canvas.parentElement;
    if (!parent) return;
    const rect = parent.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.viewW = Math.max(320, Math.floor(rect.width));
    this.viewH = Math.max(240, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.viewW * dpr);
    this.canvas.height = Math.floor(this.viewH * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public dispose(): void {
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    window.removeEventListener('resize', this.boundResize);
    this.resizeObserver?.disconnect();
    this.audio.dispose();
  }

  public startGame(): void {
    this.audio.unlock();
    this.score = 0;
    this.coins = 0;
    this.lives = 3;
    this.stompCount = 0;
    this.timeBonus = 0;
    this.resetWorld(true);
    this.state = 'PLAYING';
    this.audio.setStarMode(false);
    this.audio.startMusic();
    this.pushHud(true);
  }

  public restartLevel(): void {
    this.startGame();
  }

  public togglePause(): void {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.audio.pauseMusic();
      this.pushHud(true);
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.audio.startMusic();
      this.lastTimestamp = performance.now();
      this.pushHud(true);
    }
  }

  public toggleMute(): boolean {
    const muted = this.audio.toggleMute();
    this.pushHud(true);
    return muted;
  }

  public toggleHat(): boolean {
    this.hatEnabled = !this.hatEnabled;
    try {
      window.localStorage.setItem(HAT_KEY, this.hatEnabled ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    this.pushHud(true);
    return this.hatEnabled;
  }

  public setTouchInput(control: keyof InputState, pressed: boolean): void {
    if (pressed) this.audio.unlock();
    this.input[control] = pressed;
  }

  private resetWorld(keepTitleCamera: boolean): void {
    this.level = createWorld1_1();
    this.enemies = [];
    this.items = [];
    this.fireballs = [];
    this.brickParticles = [];
    this.fxParticles = [];
    this.coinPops = [];
    this.floatingTexts = [];
    this.bumps = [];
    this.fireworks = [];

    this.timeLeft = 400;
    this.flagY = this.level.flagTopY + 12;
    this.castleFlagOffset = 0;
    this.clearSequenceTimer = 0;
    this.clearPhase = 'none';
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.audio.setStarMode(false);

    this.player = {
      x: this.level.spawnX,
      y: this.level.spawnY - SMALL_H,
      vx: 0,
      vy: 0,
      w: PLAYER_W,
      h: SMALL_H,
      facing: 1,
      onGround: true,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      jumpHoldTimer: 0,
      power: 'small',
      invulnTimer: 0,
      starTimer: 0,
      growAnimTimer: 0,
      fireCooldown: 0,
      runCycle: 0,
      skidding: false,
      squashX: 1,
      squashY: 1,
      dead: false,
      deathTimer: 0,
      flagSliding: false,
      flagWalkingToCastle: false,
      enteredCastle: false,
      stompCombo: 0,
      lastStepDust: 0,
    };

    for (const def of this.level.enemies) {
      const ew = def.kind === 'koopa' ? 38 : 40;
      const eh = def.kind === 'koopa' ? 54 : 42;
      this.enemies.push({
        id: this.nextId++,
        kind: def.kind,
        x: def.tx * TILE_SIZE + (TILE_SIZE - ew) / 2,
        y: (def.ty + 1) * TILE_SIZE - eh,
        vx: -ENEMY_SPEED,
        vy: 0,
        w: ew,
        h: eh,
        alive: true,
        active: false,
        squished: false,
        squishTimer: 0,
        shell: false,
        shellMoving: false,
        flipped: false,
        animTime: Math.random() * 10,
        facing: -1,
      });
    }

    for (const c of this.level.worldCoins) {
      this.items.push({
        id: this.nextId++,
        kind: 'coin',
        x: c.tx * TILE_SIZE + 8,
        y: c.ty * TILE_SIZE + 6,
        vx: 0,
        vy: 0,
        w: 32,
        h: 36,
        emerging: false,
        emergeTargetY: 0,
        collected: false,
        animTime: 0,
      });
    }

    this.cameraX = keepTitleCamera ? 0 : 0;
  }

  private handleKey(e: KeyboardEvent, down: boolean): void {
    const code = e.code;
    if (
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (down && (code === 'Escape' || code === 'KeyP')) {
      if (this.state === 'PLAYING' || this.state === 'PAUSED') {
        this.togglePause();
      }
      return;
    }

    if (down && code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (down && code === 'KeyR' && (this.state === 'PLAYING' || this.state === 'GAME_OVER' || this.state === 'LEVEL_CLEAR')) {
      this.restartLevel();
      return;
    }

    if (down && code === 'Enter' && this.state === 'TITLE_MENU') {
      this.startGame();
      return;
    }

    if (code === 'ArrowLeft' || code === 'KeyA') this.input.left = down;
    if (code === 'ArrowRight' || code === 'KeyD') this.input.right = down;
    if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW' || code === 'KeyZ') {
      this.input.jump = down;
    }
    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyX') {
      this.input.run = down;
      this.input.fire = down;
    }
    if (code === 'KeyF' || code === 'KeyK') {
      this.input.fire = down;
    }
  }

  private loop = (timestamp: number): void => {
    const rawDt = (timestamp - this.lastTimestamp) / 1000;
    this.lastTimestamp = timestamp;
    const dt = Math.min(Math.max(rawDt, 0), 0.05);

    this.time += dt;

    if (this.state === 'TITLE_MENU') {
      // Gentle living showcase on title screen
      this.updateParticles(dt);
      this.render();
    } else if (this.state === 'PLAYING') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.update(dt);
      }
      this.render();
    } else if (this.state === 'LEVEL_CLEAR') {
      this.updateFireworks(dt);
      this.updateParticles(dt);
      this.render();
    } else {
      this.render();
    }

    this.pushHud(false);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    const p = this.player;

    // Update shake timer
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Update block bump bounce animations
    for (let i = this.bumps.length - 1; i >= 0; i--) {
      const b = this.bumps[i];
      b.timer += dt;
      const t = b.timer / b.duration;
      if (t >= 1) {
        this.bumps.splice(i, 1);
      } else {
        b.offsetY = -Math.sin(t * Math.PI) * 14;
      }
    }

    // Death animation sequence
    if (p.dead) {
      p.deathTimer += dt;
      if (p.deathTimer > 0.35) {
        p.vy += GRAVITY_FALL * 0.72 * dt;
        p.y += p.vy * dt;
      }
      if (p.deathTimer > 2.3) {
        this.lives--;
        if (this.lives <= 0) {
          this.state = 'GAME_OVER';
          this.saveHighScore();
          this.pushHud(true);
        } else {
          this.resetWorld(false);
          this.audio.startMusic();
          this.pushHud(true);
        }
      }
      this.updateParticles(dt);
      return;
    }

    // Flagpole clear cinematic sequence
    if (this.clearPhase !== 'none') {
      this.updateClearSequence(dt);
      this.updateParticles(dt);
      return;
    }

    // Countdown timer
    this.timeLeft = Math.max(0, this.timeLeft - dt * 1.15);
    if (this.timeLeft <= 0) {
      this.killPlayer();
      return;
    }

    // Timers
    if (p.invulnTimer > 0) p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    if (p.growAnimTimer > 0) p.growAnimTimer = Math.max(0, p.growAnimTimer - dt);
    if (p.fireCooldown > 0) p.fireCooldown = Math.max(0, p.fireCooldown - dt);
    if (p.starTimer > 0) {
      p.starTimer = Math.max(0, p.starTimer - dt);
      if (Math.random() < 0.4) {
        this.spawnParticle(
          p.x + Math.random() * p.w,
          p.y + Math.random() * p.h,
          (Math.random() - 0.5) * 60,
          -40 - Math.random() * 50,
          6,
          0.45,
          `hsl(${Math.random() * 360}, 95%, 65%)`,
          'star',
          80
        );
      }
      if (p.starTimer === 0) {
        this.audio.setStarMode(false);
      }
    }

    // Recover squash & stretch smoothly
    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    // Edge-triggered jump & fire presses
    const jumpJustPressed = this.input.jump && !this.prevJump;
    const fireJustPressed = this.input.fire && !this.prevFire;
    this.prevJump = this.input.jump;
    this.prevFire = this.input.fire;

    if (jumpJustPressed) {
      p.jumpBufferTimer = 0.12;
    } else if (p.jumpBufferTimer > 0) {
      p.jumpBufferTimer -= dt;
    }

    if (p.onGround) {
      p.coyoteTimer = 0.1;
      p.stompCombo = 0;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer -= dt;
    }

    // Fireball shooting
    if (fireJustPressed && p.power === 'fire' && p.fireCooldown <= 0 && this.fireballs.length < 2) {
      this.fireballs.push({
        x: p.x + p.w / 2 + p.facing * 18,
        y: p.y + p.h * 0.42,
        vx: p.facing * 540,
        vy: 80,
        r: 9,
        bounces: 0,
        life: 0,
        rot: 0,
      });
      p.fireCooldown = 0.22;
      this.audio.playFireball();
    }

    // Horizontal movement
    const dir = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const maxSpd = this.input.run ? MAX_RUN_SPEED : MAX_WALK_SPEED;
    const accel = p.onGround ? GROUND_ACCEL : AIR_ACCEL;

    p.skidding = false;
    if (dir !== 0) {
      p.facing = dir as 1 | -1;
      const reversing = Math.sign(p.vx) !== 0 && Math.sign(p.vx) !== dir;
      if (reversing && p.onGround && Math.abs(p.vx) > 120) {
        p.skidding = true;
        p.vx += dir * accel * 1.8 * dt;
        if (Math.random() < 0.5) {
          this.spawnParticle(
            p.x + p.w / 2,
            p.y + p.h - 2,
            -dir * (30 + Math.random() * 40),
            -25 - Math.random() * 20,
            6,
            0.35,
            '#e2e8f0',
            'smoke',
            -20
          );
        }
      } else {
        p.vx += dir * accel * dt;
      }
      if (Math.abs(p.vx) > maxSpd) {
        p.vx = Math.sign(p.vx) * (Math.abs(p.vx) - (Math.abs(p.vx) - maxSpd) * Math.min(1, dt * 8));
      }
    } else {
      const decel = p.onGround ? GROUND_FRICTION : AIR_DRAG;
      if (Math.abs(p.vx) <= decel * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * decel * dt;
    }

    // Jump trigger (coyote time + jump buffer)
    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
      p.vy = JUMP_VELOCITY - (Math.abs(p.vx) / MAX_RUN_SPEED) * 32;
      p.onGround = false;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.jumpHoldTimer = 0.28;
      p.squashX = 0.84;
      p.squashY = 1.22;
      this.audio.playJump(p.power !== 'small');
      this.spawnDustBurst(p.x + p.w / 2, p.y + p.h, 5);
    }

    // Variable jump gravity
    if (p.vy < 0) {
      if (this.input.jump && p.jumpHoldTimer > 0) {
        p.jumpHoldTimer -= dt;
        p.vy += GRAVITY_HOLD * dt;
      } else {
        p.vy += GRAVITY_RELEASE * dt;
      }
    } else {
      p.vy += GRAVITY_FALL * dt;
    }
    p.vy = Math.min(p.vy, MAX_FALL_SPEED);

    // Move & resolve horizontal collisions
    p.x += p.vx * dt;
    if (p.x < this.cameraX - 8) {
      p.x = this.cameraX - 8;
      p.vx = Math.max(0, p.vx);
    }
    this.resolvePlayerX();

    // Move & resolve vertical collisions
    const wasGrounded = p.onGround;
    p.onGround = false;
    p.y += p.vy * dt;
    this.resolvePlayerY();

    if (!wasGrounded && p.onGround) {
      p.squashX = 1.2;
      p.squashY = 0.82;
      this.spawnDustBurst(p.x + p.w / 2, p.y + p.h, 4);
    }

    // Run cycle & step dust
    if (p.onGround && Math.abs(p.vx) > 25) {
      p.runCycle += Math.abs(p.vx) * dt * 0.048;
      p.lastStepDust += dt;
      if (p.lastStepDust > 0.14 && Math.abs(p.vx) > 210) {
        p.lastStepDust = 0;
        this.spawnParticle(
          p.x + p.w / 2 - p.facing * 10,
          p.y + p.h - 2,
          -p.facing * 35,
          -18,
          5,
          0.32,
          'rgba(255,255,255,0.75)',
          'smoke',
          -10
        );
      }
    }

    // Check pit fall death
    if (p.y > this.level.height * TILE_SIZE + 90) {
      this.killPlayer();
      return;
    }

    // Check flagpole grab!
    if (p.x + p.w / 2 >= this.level.flagX - 10 && p.x + p.w / 2 <= this.level.flagX + 26) {
      this.triggerFlagpole();
      return;
    }

    // Update entities
    this.updateItems(dt);
    this.updateEnemies(dt);
    this.updateFireballs(dt);
    this.updateParticles(dt);

    // Smooth look-ahead camera (forward biased, limited back-scroll)
    const logicalW = this.viewW / (this.viewH / (this.level.height * TILE_SIZE));
    const lookAhead = p.facing * 45;
    const targetCamX = p.x + lookAhead - logicalW * 0.36;
    const maxCamX = this.level.width * TILE_SIZE - logicalW;
    const clampedTarget = Math.max(0, Math.min(maxCamX, targetCamX));
    if (clampedTarget > this.cameraX) {
      this.cameraX += (clampedTarget - this.cameraX) * Math.min(1, dt * 8.5);
    } else {
      // Allow modest back-scrolling for comfort
      const minBack = Math.max(0, this.cameraX - 240);
      const backTarget = Math.max(minBack, clampedTarget);
      if (backTarget < this.cameraX) {
        this.cameraX += (backTarget - this.cameraX) * Math.min(1, dt * 4);
      }
    }
  }

  private resolvePlayerX(): void {
    const p = this.player;
    const ts = TILE_SIZE;
    const topTy = Math.floor((p.y + 6) / ts);
    const botTy = Math.floor((p.y + p.h - 4) / ts);

    if (p.vx > 0) {
      const rightTx = Math.floor((p.x + p.w) / ts);
      for (let ty = topTy; ty <= botTy; ty++) {
        if (isSolidTile(getTile(this.level, rightTx, ty))) {
          p.x = rightTx * ts - p.w;
          p.vx = 0;
          return;
        }
      }
    } else if (p.vx < 0) {
      const leftTx = Math.floor(p.x / ts);
      for (let ty = topTy; ty <= botTy; ty++) {
        if (isSolidTile(getTile(this.level, leftTx, ty))) {
          p.x = (leftTx + 1) * ts;
          p.vx = 0;
          return;
        }
      }
    }
  }

  private resolvePlayerY(): void {
    const p = this.player;
    const ts = TILE_SIZE;
    const leftTx = Math.floor((p.x + 4) / ts);
    const rightTx = Math.floor((p.x + p.w - 4) / ts);

    if (p.vy >= 0) {
      const botTy = Math.floor((p.y + p.h) / ts);
      for (let tx = leftTx; tx <= rightTx; tx++) {
        if (isSolidTile(getTile(this.level, tx, botTy))) {
          p.y = botTy * ts - p.h;
          p.vy = 0;
          p.onGround = true;
          return;
        }
      }
    } else {
      // Moving upward: check head hit against blocks (including hidden 1-UP!)
      const topTy = Math.floor(p.y / ts);
      // Prioritize block closest to player's horizontal center
      const centerX = p.x + p.w / 2;
      let hitTx: number | null = null;
      let bestDist = Infinity;

      for (let tx = leftTx; tx <= rightTx; tx++) {
        const t = getTile(this.level, tx, topTy);
        if (isSolidTile(t) || t === TileType.HiddenOneUp) {
          const dist = Math.abs(tx * ts + ts / 2 - centerX);
          if (dist < bestDist) {
            bestDist = dist;
            hitTx = tx;
          }
        }
      }

      if (hitTx !== null) {
        p.y = (topTy + 1) * ts;
        p.vy = 60;
        p.jumpHoldTimer = 0;
        this.onHitBlock(hitTx, topTy);
      }
    }
  }

  private onHitBlock(tx: number, ty: number): void {
    const tile = getTile(this.level, tx, ty);
    const ts = TILE_SIZE;
    const cx = tx * ts + ts / 2;
    const cy = ty * ts;

    // Bump any enemy standing right on top of this block!
    for (const e of this.enemies) {
      if (!e.alive || e.flipped) continue;
      if (
        e.x + e.w > tx * ts &&
        e.x < (tx + 1) * ts &&
        Math.abs(e.y + e.h - ty * ts) < 10
      ) {
        e.flipped = true;
        e.vy = -380;
        e.vx = e.x + e.w / 2 < cx ? -110 : 110;
        this.addScore(100, e.x + e.w / 2, e.y, '#fde047');
        this.audio.playKick();
      }
    }

    const triggerBump = () => {
      const existing = this.bumps.find((b) => b.tx === tx && b.ty === ty);
      if (existing) {
        existing.timer = 0;
      } else {
        this.bumps.push({ tx, ty, offsetY: 0, timer: 0, duration: 0.16 });
      }
    };

    if (tile === TileType.HiddenOneUp) {
      setTile(this.level, tx, ty, TileType.UsedBlock);
      triggerBump();
      this.spawnBlockItem(tx, ty, 'oneup');
      this.audio.playPowerUpAppear();
      return;
    }

    if (tile === TileType.QuestionCoin) {
      setTile(this.level, tx, ty, TileType.UsedBlock);
      triggerBump();
      this.collectCoin(cx, cy - 12);
      return;
    }

    if (tile === TileType.QuestionPower) {
      setTile(this.level, tx, ty, TileType.UsedBlock);
      triggerBump();
      const kind = this.player.power === 'small' ? 'mushroom' : 'flower';
      this.spawnBlockItem(tx, ty, kind);
      this.audio.playPowerUpAppear();
      return;
    }

    if (tile === TileType.QuestionStar) {
      setTile(this.level, tx, ty, TileType.UsedBlock);
      triggerBump();
      this.spawnBlockItem(tx, ty, 'star');
      this.audio.playPowerUpAppear();
      return;
    }

    if (tile === TileType.Brick) {
      const key = `${tx},${ty}`;
      const remaining = this.level.brickCoins[key] ?? 0;
      if (remaining > 0) {
        this.level.brickCoins[key] = remaining - 1;
        triggerBump();
        this.collectCoin(cx, cy - 12);
        if (remaining - 1 <= 0) {
          setTile(this.level, tx, ty, TileType.UsedBlock);
        }
        return;
      }

      if (this.player.power !== 'small') {
        // Shatter brick!
        setTile(this.level, tx, ty, TileType.Empty);
        this.audio.playBrickBreak();
        this.addScore(50, cx, cy, '#fdba74');
        this.shake(0.12, 5);
        for (let i = 0; i < 4; i++) {
          const sx = i % 2 === 0 ? -1 : 1;
          const sy = i < 2 ? -1 : 0.3;
          this.brickParticles.push({
            x: cx + sx * 12,
            y: cy + ts / 2 + (i < 2 ? -10 : 10),
            vx: sx * (120 + Math.random() * 90),
            vy: -420 + sy * 150 - Math.random() * 80,
            rot: 0,
            vrot: sx * (9 + Math.random() * 7),
            size: 15,
            life: 0,
            maxLife: 1.1,
            color: i % 2 === 0 ? '#d8693d' : '#a63e1f',
          });
        }
      } else {
        triggerBump();
        this.audio.playBump();
      }
      return;
    }

    // Solid used/hard block thud
    this.audio.playBump();
  }

  private spawnBlockItem(
    tx: number,
    ty: number,
    kind: 'mushroom' | 'flower' | 'star' | 'oneup'
  ): void {
    const ts = TILE_SIZE;
    this.items.push({
      id: this.nextId++,
      kind,
      x: tx * ts + 4,
      y: ty * ts + 4,
      vx: kind === 'flower' ? 0 : 120,
      vy: 0,
      w: 40,
      h: 40,
      emerging: true,
      emergeTargetY: (ty - 1) * ts + 8,
      collected: false,
      animTime: 0,
    });
  }

  private collectCoin(x: number, y: number): void {
    this.coins++;
    this.score += 200;
    this.audio.playCoin();
    this.coinPops.push({
      x,
      y,
      vy: -460,
      life: 0,
      maxLife: 0.56,
      startY: y,
    });
    this.floatingTexts.push({
      x,
      y: y - 24,
      text: '+200',
      color: '#fde047',
      life: 0,
      maxLife: 0.72,
    });
    if (this.coins >= 100) {
      this.coins -= 100;
      this.lives++;
      this.audio.playOneUp();
      this.floatingTexts.push({
        x,
        y: y - 48,
        text: '+1 CAN!',
        color: '#4ade80',
        life: 0,
        maxLife: 1.1,
        big: true,
      });
    }
  }

  private updateItems(dt: number): void {
    const p = this.player;
    const ts = TILE_SIZE;

    for (const item of this.items) {
      if (item.collected) continue;
      item.animTime += dt;

      if (item.emerging) {
        item.y -= 78 * dt;
        if (item.y <= item.emergeTargetY) {
          item.y = item.emergeTargetY;
          item.emerging = false;
          if (item.kind === 'star') item.vy = -380;
        }
        continue;
      }

      if (item.kind === 'mushroom' || item.kind === 'oneup' || item.kind === 'star') {
        item.vy += GRAVITY_FALL * 0.75 * dt;
        item.x += item.vx * dt;
        // Horizontal wall bounce
        const checkTx = Math.floor((item.vx > 0 ? item.x + item.w : item.x) / ts);
        const midTy = Math.floor((item.y + item.h / 2) / ts);
        if (isSolidTile(getTile(this.level, checkTx, midTy))) {
          item.vx = -item.vx;
          item.x += item.vx * dt * 2;
        }

        item.y += item.vy * dt;
        const botTy = Math.floor((item.y + item.h) / ts);
        const lx = Math.floor((item.x + 4) / ts);
        const rx = Math.floor((item.x + item.w - 4) / ts);
        if (
          item.vy >= 0 &&
          (isSolidTile(getTile(this.level, lx, botTy)) ||
            isSolidTile(getTile(this.level, rx, botTy)))
        ) {
          item.y = botTy * ts - item.h;
          item.vy = item.kind === 'star' ? -520 : 0;
        }

        if (item.y > this.level.height * ts + 80) {
          item.collected = true;
          continue;
        }
      }

      // Check player pickup overlap
      if (aabbOverlap(p.x, p.y, p.w, p.h, item.x, item.y, item.w, item.h)) {
        item.collected = true;
        if (item.kind === 'coin') {
          this.coins++;
          this.addScore(100, item.x + item.w / 2, item.y, '#fde047');
          this.audio.playCoin();
          for (let i = 0; i < 6; i++) {
            const ang = (i * Math.PI * 2) / 6;
            this.spawnParticle(
              item.x + item.w / 2,
              item.y + item.h / 2,
              Math.cos(ang) * 90,
              Math.sin(ang) * 90,
              5,
              0.38,
              '#fef08a',
              'star',
              120
            );
          }
        } else if (item.kind === 'mushroom') {
          if (p.power === 'small') {
            p.y -= SUPER_H - SMALL_H;
            p.h = SUPER_H;
            p.power = 'super';
            p.growAnimTimer = 0.55;
          }
          this.addScore(1000, p.x + p.w / 2, p.y - 12, '#fde047', true);
          this.audio.playPowerUpCollect();
        } else if (item.kind === 'flower') {
          if (p.power === 'small') {
            p.y -= SUPER_H - SMALL_H;
            p.h = SUPER_H;
          }
          p.power = 'fire';
          p.growAnimTimer = 0.55;
          this.addScore(1000, p.x + p.w / 2, p.y - 12, '#fb923c', true);
          this.audio.playPowerUpCollect();
        } else if (item.kind === 'star') {
          p.starTimer = 10;
          this.audio.setStarMode(true);
          this.addScore(1000, p.x + p.w / 2, p.y - 12, '#fde047', true);
          this.audio.playPowerUpCollect();
        } else if (item.kind === 'oneup') {
          this.lives++;
          this.floatingTexts.push({
            x: p.x + p.w / 2,
            y: p.y - 16,
            text: '+1 CAN!',
            color: '#4ade80',
            life: 0,
            maxLife: 1.15,
            big: true,
          });
          this.audio.playOneUp();
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    const p = this.player;
    const ts = TILE_SIZE;
    const logicalW = this.viewW / (this.viewH / (this.level.height * ts));

    for (const e of this.enemies) {
      if (!e.alive) continue;

      if (!e.active && e.x < this.cameraX + logicalW + 140) {
        e.active = true;
      }
      if (!e.active) continue;

      e.animTime += dt;

      if (e.squished) {
        e.squishTimer -= dt;
        if (e.squishTimer <= 0) e.alive = false;
        continue;
      }

      if (e.flipped) {
        e.vy += GRAVITY_FALL * 0.85 * dt;
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.y > this.level.height * ts + 100) e.alive = false;
        continue;
      }

      // Gravity & movement
      e.vy += GRAVITY_FALL * 0.88 * dt;
      e.x += e.vx * dt;

      const checkTx = Math.floor((e.vx > 0 ? e.x + e.w : e.x) / ts);
      const midTy = Math.floor((e.y + e.h * 0.5) / ts);
      if (isSolidTile(getTile(this.level, checkTx, midTy))) {
        e.vx = -e.vx;
        e.facing = e.vx > 0 ? 1 : -1;
        e.x += e.vx * dt * 2;
      }

      e.y += e.vy * dt;
      const botTy = Math.floor((e.y + e.h) / ts);
      const lx = Math.floor((e.x + 4) / ts);
      const rx = Math.floor((e.x + e.w - 4) / ts);
      if (
        e.vy >= 0 &&
        (isSolidTile(getTile(this.level, lx, botTy)) ||
          isSolidTile(getTile(this.level, rx, botTy)))
      ) {
        e.y = botTy * ts - e.h;
        e.vy = 0;
      }

      if (e.y > this.level.height * ts + 100) {
        e.alive = false;
        continue;
      }

      // Moving shell knocks out other enemies!
      if (e.shell && e.shellMoving) {
        for (const other of this.enemies) {
          if (other.id === e.id || !other.alive || other.squished || other.flipped) continue;
          if (aabbOverlap(e.x, e.y, e.w, e.h, other.x, other.y, other.w, other.h)) {
            other.flipped = true;
            other.vy = -380;
            other.vx = Math.sign(e.vx) * 140;
            this.stompCount++;
            this.addScore(200, other.x + other.w / 2, other.y, '#fde047');
            this.audio.playKick();
            this.shake(0.08, 4);
          }
        }
      }

      // Player vs Enemy interaction
      if (aabbOverlap(p.x + 3, p.y + 4, p.w - 6, p.h - 6, e.x + 2, e.y + 2, e.w - 4, e.h - 2)) {
        if (p.starTimer > 0) {
          e.flipped = true;
          e.vy = -420;
          e.vx = p.x < e.x ? 220 : -220;
          this.stompCount++;
          this.addScore(200, e.x + e.w / 2, e.y, '#fde047');
          this.audio.playKick();
          this.spawnStarBurst(e.x + e.w / 2, e.y + e.h / 2);
          continue;
        }

        const isStomp = p.vy > 0 && p.y + p.h - p.vy * dt < e.y + e.h * 0.56;

        if (isStomp) {
          p.stompCombo++;
          const pts = 100 * Math.pow(2, Math.min(p.stompCombo - 1, 3));
          this.stompCount++;
          p.vy = this.input.jump ? -720 : -510;
          p.squashX = 1.24;
          p.squashY = 0.78;
          this.hitstopTimer = 0.04;
          this.shake(0.08, 3.5);
          this.audio.playStomp(p.stompCombo);
          this.addScore(pts, e.x + e.w / 2, e.y - 6, '#ffffff');
          this.spawnDustBurst(e.x + e.w / 2, e.y + e.h / 2, 6);

          if (e.kind === 'goomba') {
            e.squished = true;
            e.squishTimer = 0.45;
            e.vx = 0;
          } else {
            // Koopa enters/stops shell
            if (!e.shell) {
              e.shell = true;
              e.shellMoving = false;
              e.h = 34;
              e.y += 20;
              e.vx = 0;
            } else if (e.shellMoving) {
              e.shellMoving = false;
              e.vx = 0;
            } else {
              e.shellMoving = true;
              e.vx = p.x + p.w / 2 < e.x + e.w / 2 ? 430 : -430;
              this.audio.playKick();
            }
          }
        } else if (e.shell && !e.shellMoving) {
          // Kick stationary shell!
          e.shellMoving = true;
          e.vx = p.x + p.w / 2 < e.x + e.w / 2 ? 430 : -430;
          e.x += Math.sign(e.vx) * 16;
          this.audio.playKick();
          this.addScore(100, e.x + e.w / 2, e.y, '#fde047');
        } else if (p.invulnTimer <= 0) {
          this.hurtPlayer();
        }
      }
    }
  }

  private updateFireballs(dt: number): void {
    const ts = TILE_SIZE;
    for (let i = this.fireballs.length - 1; i >= 0; i--) {
      const fb = this.fireballs[i];
      fb.life += dt;
      fb.rot += dt * 14;
      fb.vy += 1700 * dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;

      let remove = fb.life > 3.2;

      // Ground bounce
      const tx = Math.floor(fb.x / ts);
      const botTy = Math.floor((fb.y + fb.r) / ts);
      if (fb.vy > 0 && isSolidTile(getTile(this.level, tx, botTy))) {
        fb.y = botTy * ts - fb.r;
        fb.vy = -420;
        fb.bounces++;
        if (fb.bounces > 5) remove = true;
      }

      // Wall hit
      const wallTx = Math.floor((fb.x + Math.sign(fb.vx) * fb.r) / ts);
      const midTy = Math.floor(fb.y / ts);
      if (isSolidTile(getTile(this.level, wallTx, midTy))) {
        remove = true;
      }

      // Enemy hit
      for (const e of this.enemies) {
        if (!e.alive || e.squished || e.flipped) continue;
        if (aabbOverlap(fb.x - fb.r, fb.y - fb.r, fb.r * 2, fb.r * 2, e.x, e.y, e.w, e.h)) {
          e.flipped = true;
          e.vy = -340;
          e.vx = Math.sign(fb.vx) * 150;
          this.stompCount++;
          this.addScore(200, e.x + e.w / 2, e.y, '#fb923c');
          this.audio.playKick();
          this.spawnStarBurst(fb.x, fb.y);
          remove = true;
          break;
        }
      }

      if (remove) {
        this.spawnParticle(fb.x, fb.y, 0, 0, 12, 0.25, '#fb923c', 'ring', 0);
        this.fireballs.splice(i, 1);
      }
    }
  }

  private hurtPlayer(): void {
    const p = this.player;
    if (p.power !== 'small') {
      const oldH = p.h;
      p.power = 'small';
      p.h = SMALL_H;
      p.y += oldH - SMALL_H;
      p.invulnTimer = 2.0;
      p.growAnimTimer = 0.45;
      this.audio.playHurt();
      this.shake(0.16, 6);
      this.spawnDustBurst(p.x + p.w / 2, p.y + p.h / 2, 10);
    } else {
      this.killPlayer();
    }
  }

  private killPlayer(): void {
    const p = this.player;
    if (p.dead) return;
    p.dead = true;
    p.deathTimer = 0;
    p.vx = 0;
    p.vy = -640;
    this.shake(0.2, 7);
    this.audio.playDeath();
  }

  private triggerFlagpole(): void {
    const p = this.player;
    this.clearPhase = 'slide';
    this.clearSequenceTimer = 0;
    p.vx = 0;
    p.vy = 0;
    p.x = this.level.flagX - p.w + 4;
    p.facing = 1;
    p.flagSliding = true;

    const heightRatio = Math.max(
      0,
      Math.min(1, (this.level.flagBottomY - p.y) / (this.level.flagBottomY - this.level.flagTopY))
    );
    const flagBonus = heightRatio > 0.78 ? 5000 : heightRatio > 0.48 ? 2000 : heightRatio > 0.2 ? 800 : 400;
    this.addScore(flagBonus, this.level.flagX, p.y - 16, '#fde047', true);
    this.audio.playFlagpole();
  }

  private updateClearSequence(dt: number): void {
    const p = this.player;
    this.clearSequenceTimer += dt;

    if (this.clearPhase === 'slide') {
      const targetY = this.level.flagBottomY - p.h;
      const slideSpeed = 240;
      if (p.y < targetY) p.y = Math.min(targetY, p.y + slideSpeed * dt);
      if (this.flagY < this.level.flagBottomY - 48) {
        this.flagY = Math.min(this.level.flagBottomY - 48, this.flagY + slideSpeed * dt);
      }
      if (p.y >= targetY && this.flagY >= this.level.flagBottomY - 48) {
        this.clearPhase = 'walk';
        this.clearSequenceTimer = 0;
        p.flagSliding = false;
        p.x = this.level.flagX + 18;
        this.audio.playLevelClear();
      }
    } else if (this.clearPhase === 'walk') {
      p.facing = 1;
      p.vx = 148;
      p.x += p.vx * dt;
      p.y = this.level.castleGroundY - p.h;
      p.onGround = true;
      p.runCycle += p.vx * dt * 0.048;

      if (p.x >= this.level.castleX - p.w / 2) {
        p.enteredCastle = true;
        this.timeBonus = Math.floor(this.timeLeft) * 10;
        this.score += this.timeBonus;
        this.clearPhase = 'fireworks';
        this.clearSequenceTimer = 0;
        this.saveHighScore();

        // Schedule joyful victory fireworks!
        const colors = ['#facc15', '#fb7185', '#4ade80', '#38bdf8', '#c084fc'];
        for (let i = 0; i < 6; i++) {
          this.fireworks.push({
            x: this.level.castleX - 180 + i * 74,
            y: 120 + (i % 3) * 48,
            color: colors[i % colors.length],
            timer: 0.25 + i * 0.36,
            burst: false,
          });
        }
      }
    } else if (this.clearPhase === 'fireworks') {
      this.castleFlagOffset = Math.min(1, this.castleFlagOffset + dt * 1.1);
      this.updateFireworks(dt);
      if (this.clearSequenceTimer > 2.6) {
        this.clearPhase = 'done';
        this.state = 'LEVEL_CLEAR';
        this.pushHud(true);
      }
    }
  }

  private updateFireworks(dt: number): void {
    for (const fw of this.fireworks) {
      if (fw.burst) continue;
      fw.timer -= dt;
      if (fw.timer <= 0) {
        fw.burst = true;
        this.audio.playFirework();
        this.score += 500;
        this.floatingTexts.push({
          x: fw.x,
          y: fw.y,
          text: '+500',
          color: fw.color,
          life: 0,
          maxLife: 0.9,
          big: true,
        });
        for (let i = 0; i < 20; i++) {
          const ang = (i * Math.PI * 2) / 20;
          const spd = 85 + Math.random() * 145;
          this.spawnParticle(
            fw.x,
            fw.y,
            Math.cos(ang) * spd,
            Math.sin(ang) * spd,
            5 + Math.random() * 4,
            0.75 + Math.random() * 0.35,
            fw.color,
            'star',
            180
          );
        }
        this.spawnParticle(fw.x, fw.y, 0, 0, 22, 0.45, fw.color, 'ring', 0);
      }
    }
  }

  private updateParticles(dt: number): void {
    for (let i = this.brickParticles.length - 1; i >= 0; i--) {
      const bp = this.brickParticles[i];
      bp.life += dt;
      bp.vy += 1450 * dt;
      bp.x += bp.vx * dt;
      bp.y += bp.vy * dt;
      bp.rot += bp.vrot * dt;
      if (bp.life >= bp.maxLife) this.brickParticles.splice(i, 1);
    }

    for (let i = this.fxParticles.length - 1; i >= 0; i--) {
      const fp = this.fxParticles[i];
      fp.life += dt;
      fp.vy += fp.gravity * dt;
      fp.x += fp.vx * dt;
      fp.y += fp.vy * dt;
      if (fp.life >= fp.maxLife) this.fxParticles.splice(i, 1);
    }

    for (let i = this.coinPops.length - 1; i >= 0; i--) {
      const cp = this.coinPops[i];
      cp.life += dt;
      cp.vy += 1400 * dt;
      cp.y += cp.vy * dt;
      if (cp.life >= cp.maxLife) this.coinPops.splice(i, 1);
    }

    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life += dt;
      ft.y -= 54 * dt;
      if (ft.life >= ft.maxLife) this.floatingTexts.splice(i, 1);
    }
  }

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    shape: FxParticle['shape'],
    gravity: number
  ): void {
    this.fxParticles.push({ x, y, vx, vy, size, life: 0, maxLife, color, shape, gravity });
  }

  private spawnDustBurst(x: number, y: number, count: number): void {
    for (let i = 0; i < count; i++) {
      this.spawnParticle(
        x + (Math.random() - 0.5) * 18,
        y - 2,
        (Math.random() - 0.5) * 110,
        -30 - Math.random() * 60,
        5 + Math.random() * 4,
        0.35 + Math.random() * 0.2,
        'rgba(255,255,255,0.82)',
        'smoke',
        -25
      );
    }
  }

  private spawnStarBurst(x: number, y: number): void {
    const colors = ['#fde047', '#fb923c', '#ffffff'];
    for (let i = 0; i < 10; i++) {
      const ang = (i * Math.PI * 2) / 10;
      const spd = 80 + Math.random() * 110;
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        6,
        0.48,
        colors[i % colors.length],
        'star',
        120
      );
    }
  }

  private addScore(pts: number, x: number, y: number, color: string, big = false): void {
    this.score += pts;
    if (this.score > this.highScore) this.highScore = this.score;
    this.floatingTexts.push({
      x,
      y,
      text: `+${pts}`,
      color,
      life: 0,
      maxLife: big ? 1.05 : 0.72,
      big,
    });
  }

  private shake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private saveHighScore(): void {
    if (this.score > this.highScore) this.highScore = this.score;
    try {
      window.localStorage.setItem(HIGH_SCORE_KEY, String(this.highScore));
    } catch {
      // ignore storage errors
    }
  }

  private pushHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudPush < 90) return;
    this.lastHudPush = now;

    const progress = Math.max(
      0,
      Math.min(1, (this.player.x - this.level.spawnX) / (this.level.flagX - this.level.spawnX))
    );

    this.onHudUpdate({
      state: this.state,
      score: this.score,
      highScore: this.highScore,
      coins: this.coins,
      lives: this.lives,
      timeLeft: Math.ceil(this.timeLeft),
      power: this.player.power,
      muted: this.audio.isMuted(),
      hatEnabled: this.hatEnabled,
      progress,
      timeBonus: this.timeBonus,
      stompCount: this.stompCount,
      clearReason: this.state === 'LEVEL_CLEAR' ? 'flag' : null,
    });
  }

  private render(): void {
    const sx =
      this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;
    const sy =
      this.shakeTimer > 0 ? (Math.random() - 0.5) * 2 * this.shakeIntensity : 0;

    renderGame(this.ctx, this.viewW, this.viewH, {
      level: this.level,
      player: this.player,
      enemies: this.enemies,
      items: this.items,
      fireballs: this.fireballs,
      brickParticles: this.brickParticles,
      fxParticles: this.fxParticles,
      coinPops: this.coinPops,
      floatingTexts: this.floatingTexts,
      bumps: this.bumps,
      cameraX: this.cameraX,
      time: this.time,
      flagY: this.flagY,
      castleFlagOffset: this.castleFlagOffset,
      shakeX: sx,
      shakeY: sy,
      hatEnabled: this.hatEnabled,
      facePack: this.facePack,
      showTitleShowcase: this.state === 'TITLE_MENU',
    });
  }
}

function aabbOverlap(
  ax: number,
  ay: number,
  aw: number,
  ah: number,
  bx: number,
  by: number,
  bw: number,
  bh: number
): boolean {
  return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
}
