import { drawHeroCap, FaceSpritePack } from './faceSprite';
import { getTile } from './level1_1';
import {
  BgCloud,
  BlockBump,
  BrickParticle,
  CoinPop,
  Enemy,
  Fireball,
  FloatingText,
  FxParticle,
  Item,
  LevelData,
  Player,
  TileType,
} from './types';

export interface RenderContextState {
  level: LevelData;
  player: Player;
  enemies: Enemy[];
  items: Item[];
  fireballs: Fireball[];
  brickParticles: BrickParticle[];
  fxParticles: FxParticle[];
  coinPops: CoinPop[];
  floatingTexts: FloatingText[];
  bumps: BlockBump[];
  cameraX: number;
  time: number;
  flagY: number;
  castleFlagOffset: number;
  shakeX: number;
  shakeY: number;
  hatEnabled: boolean;
  facePack: FaceSpritePack;
  showTitleShowcase: boolean;
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  viewW: number,
  viewH: number,
  s: RenderContextState
): void {
  const { level, cameraX, time } = s;
  const ts = level.tileSize;
  const worldH = level.height * ts; // 720 logical pixels

  // Scale canvas height to fill cleanly while keeping rich vertical framing
  const scale = viewH / worldH;
  const logicalW = viewW / scale;

  ctx.save();
  ctx.scale(scale, scale);

  // Subtle camera screen shake
  ctx.translate(s.shakeX, s.shakeY);

  // 1. Sky gradient + warm sunlit rays
  drawSky(ctx, logicalW, worldH, time);

  // 2. Distant misty mountains (slow parallax)
  drawMountains(ctx, logicalW, worldH, cameraX);

  // 3. Drifting multi-layer volumetric clouds
  drawClouds(ctx, level.clouds, cameraX, logicalW, time);

  // 4. Rolling emerald hills, bushes & flowers (world space parallax)
  ctx.save();
  ctx.translate(-cameraX, 0);

  drawProps(ctx, level, cameraX, logicalW, time);

  // 5. Castle (background landmark behind flagpole walk)
  drawCastle(ctx, level.castleX, level.castleGroundY, s.castleFlagOffset, time);

  // 6. Flagpole & pennant
  drawFlagpole(ctx, level.flagX, level.flagTopY, level.flagBottomY, s.flagY, time);

  // 7. World tiles (Ground, Bricks, Question Blocks, Hard Blocks, Pipes)
  const startTx = Math.max(0, Math.floor(cameraX / ts) - 1);
  const endTx = Math.min(level.width - 1, Math.ceil((cameraX + logicalW) / ts) + 1);

  const bumpMap = new Map<string, number>();
  for (const b of s.bumps) {
    bumpMap.set(`${b.tx},${b.ty}`, b.offsetY);
  }

  for (let ty = 0; ty < level.height; ty++) {
    for (let tx = startTx; tx <= endTx; tx++) {
      const tile = getTile(level, tx, ty);
      if (tile === TileType.Empty || tile === TileType.HiddenOneUp) continue;
      const bumpY = bumpMap.get(`${tx},${ty}`) ?? 0;
      const x = tx * ts;
      const y = ty * ts + bumpY;
      drawTile(ctx, tile, x, y, ts, time, level, tx, ty);
    }
  }

  // 8. Emerging/active power-ups & floating world coins
  for (const item of s.items) {
    if (item.collected) continue;
    if (item.x + item.w < cameraX - 60 || item.x > cameraX + logicalW + 60) continue;
    drawItem(ctx, item, time);
  }

  // 9. Enemies
  for (const enemy of s.enemies) {
    if (!enemy.alive) continue;
    if (enemy.x + enemy.w < cameraX - 80 || enemy.x > cameraX + logicalW + 80) continue;
    drawEnemy(ctx, enemy, time);
  }

  // 10. Coin pop arcs from blocks
  for (const cp of s.coinPops) {
    drawCoinPop(ctx, cp, time);
  }

  // 11. Player Hero (with crisp photo face!)
  if (!s.player.enteredCastle) {
    drawPlayer(ctx, s.player, s.facePack, s.hatEnabled, time);
  }

  // 12. Fireballs
  for (const fb of s.fireballs) {
    drawFireball(ctx, fb);
  }

  // 13. Brick shatter particles & general FX particles
  drawBrickParticles(ctx, s.brickParticles);
  drawFxParticles(ctx, s.fxParticles);

  // 14. Floating score texts
  drawFloatingTexts(ctx, s.floatingTexts);

  ctx.restore();

  // Gentle warm sunlight atmospheric veil near bottom/top edges
  const vig = ctx.createLinearGradient(0, 0, 0, worldH);
  vig.addColorStop(0, 'rgba(255,255,255,0.06)');
  vig.addColorStop(0.75, 'rgba(255,255,255,0)');
  vig.addColorStop(1, 'rgba(15,32,22,0.14)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, logicalW, worldH);

  ctx.restore();
}

function drawSky(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  time: number
): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#2563eb');
  sky.addColorStop(0.35, '#4aa3f5');
  sky.addColorStop(0.72, '#8ed2ff');
  sky.addColorStop(1, '#d8f1ff');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Warm sun orb & soft atmospheric corona
  const sunX = w * 0.8;
  const sunY = h * 0.19;
  const glow = ctx.createRadialGradient(sunX, sunY, 18, sunX, sunY, 220);
  glow.addColorStop(0, 'rgba(255,251,230,0.92)');
  glow.addColorStop(0.28, 'rgba(254,240,138,0.42)');
  glow.addColorStop(0.6, 'rgba(255,247,205,0.14)');
  glow.addColorStop(1, 'rgba(255,247,205,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 220, 0, Math.PI * 2);
  ctx.fill();

  // Subtle slow rotating light beams
  ctx.save();
  ctx.translate(sunX, sunY);
  ctx.rotate(time * 0.035);
  ctx.fillStyle = 'rgba(255,252,230,0.06)';
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-42, 420);
    ctx.lineTo(42, 420);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawMountains(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  cameraX: number
): void {
  const base = h - 96;
  const scroll = -(cameraX * 0.16) % 720;

  for (let x = scroll - 720; x < w + 720; x += 720) {
    // Back distant misty range
    ctx.fillStyle = '#73b3dc';
    ctx.beginPath();
    ctx.moveTo(x - 80, base);
    ctx.quadraticCurveTo(x + 120, base - 250, x + 310, base - 65);
    ctx.quadraticCurveTo(x + 480, base - 310, x + 760, base);
    ctx.closePath();
    ctx.fill();

    // Soft snow cap on taller peak
    ctx.fillStyle = 'rgba(240,249,255,0.65)';
    ctx.beginPath();
    ctx.moveTo(x + 422, base - 165);
    ctx.quadraticCurveTo(x + 486, base - 225, x + 558, base - 160);
    ctx.quadraticCurveTo(x + 515, base - 140, x + 488, base - 155);
    ctx.quadraticCurveTo(x + 455, base - 140, x + 422, base - 165);
    ctx.closePath();
    ctx.fill();

    // Mid emerald mountain silhouette
    const mg = ctx.createLinearGradient(0, base - 180, 0, base);
    mg.addColorStop(0, '#4a9e82');
    mg.addColorStop(1, '#2f7a64');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.moveTo(x - 10, base);
    ctx.quadraticCurveTo(x + 190, base - 185, x + 390, base);
    ctx.quadraticCurveTo(x + 580, base - 145, x + 760, base);
    ctx.closePath();
    ctx.fill();
  }
}

function drawClouds(
  ctx: CanvasRenderingContext2D,
  clouds: BgCloud[],
  cameraX: number,
  viewW: number,
  time: number
): void {
  const wrapW = 11200;
  for (const c of clouds) {
    const parallax = c.layer === 0 ? 0.22 : 0.36;
    let sx = ((c.x - cameraX * parallax + time * c.speed) % wrapW + wrapW) % wrapW - 220;
    if (sx > viewW + 260) sx -= wrapW;
    if (sx < -260 || sx > viewW + 260) continue;

    ctx.save();
    ctx.translate(sx, c.y);
    ctx.scale(c.scale, c.scale);
    ctx.globalAlpha = c.layer === 0 ? 0.82 : 0.96;

    // Soft cool shadow underside
    ctx.fillStyle = '#c5e2f7';
    ctx.beginPath();
    ctx.ellipse(0, 12, 68, 22, 0, 0, Math.PI * 2);
    ctx.fill();

    // Fluffy sunlit cloud lobes
    ctx.fillStyle = '#ffffff';
    const puffs = [
      [-40, 4, 24],
      [-15, -10, 32],
      [18, -6, 28],
      [42, 6, 21],
      [4, 8, 26],
    ];
    for (const [px, py, pr] of puffs) {
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Subtle warm sunlit top highlight
    ctx.fillStyle = 'rgba(255,253,240,0.6)';
    ctx.beginPath();
    ctx.ellipse(-6, -24, 30, 10, -0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }
}

function drawProps(
  ctx: CanvasRenderingContext2D,
  level: LevelData,
  cameraX: number,
  viewW: number,
  time: number
): void {
  for (const p of level.props) {
    if (p.x < cameraX - 280 || p.x > cameraX + viewW + 280) continue;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(p.scale, p.scale);

    if (p.kind === 'hillLarge' || p.kind === 'hillSmall') {
      const hw = p.kind === 'hillLarge' ? 148 : 88;
      const hh = p.kind === 'hillLarge' ? 132 : 76;
      const grad = ctx.createLinearGradient(0, -hh, 0, 0);
      grad.addColorStop(0, '#59c769');
      grad.addColorStop(0.55, '#2e9e4c');
      grad.addColorStop(1, '#1f7a38');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(-hw, 0);
      ctx.bezierCurveTo(-hw * 0.58, -hh * 1.12, hw * 0.58, -hh * 1.12, hw, 0);
      ctx.closePath();
      ctx.fill();

      // Crisp dark emerald hill rim
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#185e2a';
      ctx.stroke();

      // Subtle playful hillside dots / grass accents
      ctx.fillStyle = 'rgba(134,239,172,0.28)';
      ctx.beginPath();
      ctx.ellipse(-hw * 0.25, -hh * 0.36, 12, 6, -0.35, 0, Math.PI * 2);
      ctx.ellipse(hw * 0.2, -hh * 0.52, 10, 5, 0.25, 0, Math.PI * 2);
      ctx.ellipse(hw * 0.08, -hh * 0.22, 14, 6, 0.1, 0, Math.PI * 2);
      ctx.fill();
    } else if (
      p.kind === 'bushLarge' ||
      p.kind === 'bushMedium' ||
      p.kind === 'bushSmall'
    ) {
      const sway = Math.sin(time * 1.8 + p.x * 0.01) * 1.8;
      const lobes =
        p.kind === 'bushLarge'
          ? [
              [-52, -16, 22],
              [-24, -26, 28],
              [6, -30, 30],
              [34, -24, 26],
              [56, -15, 20],
            ]
          : p.kind === 'bushMedium'
          ? [
              [-32, -15, 20],
              [0, -26, 28],
              [32, -15, 20],
            ]
          : [
              [-18, -14, 18],
              [4, -22, 24],
              [22, -14, 16],
            ];

      ctx.fillStyle = '#1f7a38';
      for (const [lx, ly, lr] of lobes) {
        ctx.beginPath();
        ctx.arc(lx + sway, ly, lr + 3, 0, Math.PI * 2);
        ctx.fill();
      }
      const bg = ctx.createLinearGradient(0, -56, 0, 0);
      bg.addColorStop(0, '#6ee787');
      bg.addColorStop(0.6, '#2ea44f');
      bg.addColorStop(1, '#1e7535');
      ctx.fillStyle = bg;
      for (const [lx, ly, lr] of lobes) {
        ctx.beginPath();
        ctx.arc(lx + sway, ly, lr, 0, Math.PI * 2);
        ctx.fill();
      }
      // Subtle glossy dew highlights
      ctx.fillStyle = 'rgba(220,252,231,0.45)';
      for (const [lx, ly, lr] of lobes) {
        ctx.beginPath();
        ctx.ellipse(lx + sway - lr * 0.25, ly - lr * 0.42, lr * 0.34, lr * 0.16, -0.35, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (p.kind === 'flowerPatch') {
      const sway = Math.sin(time * 2.5 + p.x * 0.02) * 2;
      const flowers = [
        [-14, '#fef08a'],
        [4, '#ffffff'],
        [20, '#fda4af'],
      ] as const;
      for (const [fx, col] of flowers) {
        ctx.strokeStyle = '#166534';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(fx, 0);
        ctx.quadraticCurveTo(fx + sway * 0.5, -10, fx + sway, -18);
        ctx.stroke();
        ctx.fillStyle = col;
        for (let a = 0; a < 5; a++) {
          const ang = (a * Math.PI * 2) / 5;
          ctx.beginPath();
          ctx.arc(fx + sway + Math.cos(ang) * 4.5, -19 + Math.sin(ang) * 4.5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.arc(fx + sway, -19, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}

function drawTile(
  ctx: CanvasRenderingContext2D,
  tile: TileType,
  x: number,
  y: number,
  ts: number,
  time: number,
  level: LevelData,
  tx: number,
  ty: number
): void {
  if (tile === TileType.Ground) {
    const isTop = getTile(level, tx, ty - 1) !== TileType.Ground;
    // Rich terracotta earth base
    ctx.fillStyle = '#9a4f2b';
    ctx.fillRect(x, y, ts, ts);

    // Textured cobblestones with rounded shading
    const stones = [
      [2, 2, 21, 19],
      [25, 2, 21, 19],
      [2, 24, 13, 21],
      [17, 24, 29, 21],
    ];
    for (const [sx, sy, sw, sh] of stones) {
      ctx.fillStyle = '#b45d32';
      roundRect(ctx, x + sx, y + sy, sw, sh, 4);
      ctx.fill();
      ctx.fillStyle = '#c86f3f';
      roundRect(ctx, x + sx + 1, y + sy + 1, sw - 4, sh * 0.45, 3);
      ctx.fill();
      ctx.fillStyle = '#75381d';
      roundRect(ctx, x + sx, y + sy + sh - 3, sw, 3, 2);
      ctx.fill();
    }

    if (isTop) {
      // Lush overhanging emerald turf cap
      const gg = ctx.createLinearGradient(x, y, x, y + 18);
      gg.addColorStop(0, '#5ee16a');
      gg.addColorStop(0.55, '#29a845');
      gg.addColorStop(1, '#1c7c32');
      ctx.fillStyle = gg;
      ctx.fillRect(x, y, ts, 14);

      // Scalloped hanging grass lip
      ctx.beginPath();
      ctx.moveTo(x, y + 12);
      ctx.quadraticCurveTo(x + 8, y + 20, x + 16, y + 12);
      ctx.quadraticCurveTo(x + 24, y + 21, x + 32, y + 12);
      ctx.quadraticCurveTo(x + 40, y + 19, x + 48, y + 12);
      ctx.lineTo(x + 48, y + 2);
      ctx.lineTo(x, y + 2);
      ctx.closePath();
      ctx.fill();

      // Sunlit rim highlight
      ctx.fillStyle = '#8ef596';
      ctx.fillRect(x, y, ts, 3);
      // Drop shadow under lip
      ctx.fillStyle = 'rgba(42,18,8,0.28)';
      ctx.fillRect(x, y + 16, ts, 4);
    }
    return;
  }

  if (tile === TileType.Brick) {
    // Warm clay brick with beveled edges
    ctx.fillStyle = '#5c2410';
    ctx.fillRect(x, y, ts, ts);

    const drawSubBrick = (bx: number, by: number, bw: number, bh: number) => {
      const grad = ctx.createLinearGradient(bx, by, bx, by + bh);
      grad.addColorStop(0, '#d8693d');
      grad.addColorStop(0.55, '#b84b26');
      grad.addColorStop(1, '#8c3318');
      ctx.fillStyle = grad;
      roundRect(ctx, bx, by, bw, bh, 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,214,175,0.42)';
      ctx.fillRect(bx + 1, by + 1, bw - 2, 2);
    };

    drawSubBrick(x + 2, y + 2, 21, 13);
    drawSubBrick(x + 25, y + 2, 21, 13);
    drawSubBrick(x + 2, y + 17, 10, 14);
    drawSubBrick(x + 14, y + 17, 20, 14);
    drawSubBrick(x + 36, y + 17, 10, 14);
    drawSubBrick(x + 2, y + 33, 21, 13);
    drawSubBrick(x + 25, y + 33, 21, 13);
    return;
  }

  if (
    tile === TileType.QuestionCoin ||
    tile === TileType.QuestionPower ||
    tile === TileType.QuestionStar ||
    tile === TileType.QuestionOneUp
  ) {
    const pulse = (Math.sin(time * 5.2 + tx * 0.4) + 1) * 0.5;
    // Outer frame shadow
    ctx.fillStyle = '#78350f';
    roundRect(ctx, x, y, ts, ts, 6);
    ctx.fill();

    // Rich burnished gold gradient
    const qg = ctx.createLinearGradient(x, y, x + ts, y + ts);
    qg.addColorStop(0, pulse > 0.5 ? '#fde047' : '#facc15');
    qg.addColorStop(0.55, '#f59e0b');
    qg.addColorStop(1, '#d97706');
    ctx.fillStyle = qg;
    roundRect(ctx, x + 2.5, y + 2.5, ts - 5, ts - 5, 4.5);
    ctx.fill();

    // Specular highlight top-left
    ctx.fillStyle = 'rgba(255,251,235,0.55)';
    roundRect(ctx, x + 4, y + 4, ts - 12, 6, 3);
    ctx.fill();

    // Diagonal traveling sheen
    const sheenPhase = ((time * 1.1 + tx * 0.15) % 2.4) - 0.5;
    if (sheenPhase >= 0 && sheenPhase <= 1) {
      ctx.save();
      roundRect(ctx, x + 3, y + 3, ts - 6, ts - 6, 4);
      ctx.clip();
      ctx.fillStyle = 'rgba(255,255,255,0.34)';
      ctx.beginPath();
      const sx = x - 16 + sheenPhase * (ts + 36);
      ctx.moveTo(sx, y);
      ctx.lineTo(sx + 10, y);
      ctx.lineTo(sx - 6, y + ts);
      ctx.lineTo(sx - 16, y + ts);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Corner rivets
    ctx.fillStyle = '#92400e';
    const rivets = [
      [8, 8],
      [ts - 8, 8],
      [8, ts - 8],
      [ts - 8, ts - 8],
    ];
    for (const [rx, ry] of rivets) {
      ctx.beginPath();
      ctx.arc(x + rx, y + ry, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Embossed '?' glyph
    ctx.font = '800 29px "Bricolage Grotesque", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#78350f';
    ctx.fillText('?', x + ts / 2 + 1.5, y + ts / 2 + 2.5);
    ctx.fillStyle = '#fffbeb';
    ctx.fillText('?', x + ts / 2, y + ts / 2 + 1);
    return;
  }

  if (tile === TileType.UsedBlock) {
    ctx.fillStyle = '#3b2416';
    roundRect(ctx, x, y, ts, ts, 5);
    ctx.fill();
    const ug = ctx.createLinearGradient(x, y, x, y + ts);
    ug.addColorStop(0, '#9c6a4a');
    ug.addColorStop(1, '#6d452d');
    ctx.fillStyle = ug;
    roundRect(ctx, x + 3, y + 3, ts - 6, ts - 6, 3.5);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,237,213,0.18)';
    ctx.fillRect(x + 5, y + 5, ts - 10, 4);
    // Corner bolts
    ctx.fillStyle = '#472a19';
    for (const [rx, ry] of [
      [9, 9],
      [ts - 9, 9],
      [9, ts - 9],
      [ts - 9, ts - 9],
    ]) {
      ctx.beginPath();
      ctx.arc(x + rx, y + ry, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }

  if (tile === TileType.HardBlock) {
    ctx.fillStyle = '#4b3b30';
    roundRect(ctx, x, y, ts, ts, 3);
    ctx.fill();
    // Chiseled pyramid stone face
    ctx.fillStyle = '#9c8370';
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 2);
    ctx.lineTo(x + ts - 2, y + 2);
    ctx.lineTo(x + ts / 2, y + ts / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#786253';
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 2);
    ctx.lineTo(x + ts / 2, y + ts / 2);
    ctx.lineTo(x + 2, y + ts - 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#634f42';
    ctx.beginPath();
    ctx.moveTo(x + ts - 2, y + 2);
    ctx.lineTo(x + ts - 2, y + ts - 2);
    ctx.lineTo(x + ts / 2, y + ts / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#524034';
    ctx.beginPath();
    ctx.moveTo(x + 2, y + ts - 2);
    ctx.lineTo(x + ts - 2, y + ts - 2);
    ctx.lineTo(x + ts / 2, y + ts / 2);
    ctx.closePath();
    ctx.fill();
    // Center flat stone crown
    ctx.fillStyle = '#8b7361';
    roundRect(ctx, x + 9, y + 9, ts - 18, ts - 18, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,245,235,0.22)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 9, y + 9, ts - 18, ts - 18);
    return;
  }

  // Cylindrical glossy emerald Warp Pipes
  if (tile === TileType.PipeTopLeft || tile === TileType.PipeTopRight) {
    if (tile === TileType.PipeTopRight) return; // drawn together cleanly from left
    const pw = ts * 2;
    const lipX = x - 5;
    const lipW = pw + 10;

    // Outer deep shadow stroke
    ctx.fillStyle = '#0c3b1b';
    roundRect(ctx, lipX, y, lipW, ts, 6);
    ctx.fill();

    // Cylindrical green gradient across full width
    const pg = ctx.createLinearGradient(lipX, y, lipX + lipW, y);
    pg.addColorStop(0, '#14532d');
    pg.addColorStop(0.16, '#22c55e');
    pg.addColorStop(0.28, '#86efac');
    pg.addColorStop(0.42, '#22c55e');
    pg.addColorStop(0.75, '#15803d');
    pg.addColorStop(1, '#0c4020');
    ctx.fillStyle = pg;
    roundRect(ctx, lipX + 3, y + 3, lipW - 6, ts - 6, 4);
    ctx.fill();

    // Top specular highlight rim
    ctx.fillStyle = 'rgba(220,252,231,0.55)';
    ctx.fillRect(lipX + 6, y + 5, lipW - 12, 4);

    // Bottom collar shadow line
    ctx.fillStyle = 'rgba(5,32,14,0.38)';
    ctx.fillRect(lipX + 4, y + ts - 10, lipW - 8, 6);
    return;
  }

  if (tile === TileType.PipeBodyLeft || tile === TileType.PipeBodyRight) {
    if (tile === TileType.PipeBodyRight) return; // drawn together cleanly from left
    const pw = ts * 2;
    ctx.fillStyle = '#0c3b1b';
    ctx.fillRect(x, y, pw, ts);

    const pg = ctx.createLinearGradient(x, y, x + pw, y);
    pg.addColorStop(0, '#14532d');
    pg.addColorStop(0.16, '#1fb857');
    pg.addColorStop(0.28, '#7ef0a6');
    pg.addColorStop(0.42, '#1eaa50');
    pg.addColorStop(0.76, '#147a3a');
    pg.addColorStop(1, '#0a3a1c');
    ctx.fillStyle = pg;
    ctx.fillRect(x + 3, y, pw - 6, ts);

    // Subtle under-lip ambient occlusion shadow on topmost body tile
    if (getTile(level, tx, ty - 1) === TileType.PipeTopLeft) {
      const ao = ctx.createLinearGradient(x, y, x, y + 12);
      ao.addColorStop(0, 'rgba(6,28,12,0.48)');
      ao.addColorStop(1, 'rgba(6,28,12,0)');
      ctx.fillStyle = ao;
      ctx.fillRect(x + 3, y, pw - 6, 12);
    }
  }
}

function drawFlagpole(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  bottomY: number,
  flagY: number,
  time: number
): void {
  // Metallic pole shaft
  const pg = ctx.createLinearGradient(x - 6, 0, x + 6, 0);
  pg.addColorStop(0, '#64748b');
  pg.addColorStop(0.35, '#f8fafc');
  pg.addColorStop(0.7, '#94a3b8');
  pg.addColorStop(1, '#475569');
  ctx.fillStyle = pg;
  ctx.fillRect(x - 5, topY, 10, bottomY - topY);

  // Rippling pennant flag
  const wave = Math.sin(time * 6) * 5;
  ctx.save();
  ctx.fillStyle = '#0f3d21';
  ctx.beginPath();
  ctx.moveTo(x - 5, flagY);
  ctx.lineTo(x - 62, flagY + 20 + wave * 0.5);
  ctx.lineTo(x - 5, flagY + 42);
  ctx.closePath();
  ctx.fill();

  const fg = ctx.createLinearGradient(x - 62, flagY, x - 5, flagY + 42);
  fg.addColorStop(0, '#4ade80');
  fg.addColorStop(0.55, '#16a34a');
  fg.addColorStop(1, '#14532d');
  ctx.fillStyle = fg;
  ctx.beginPath();
  ctx.moveTo(x - 5, flagY + 3);
  ctx.lineTo(x - 58, flagY + 21 + wave * 0.5);
  ctx.lineTo(x - 5, flagY + 39);
  ctx.closePath();
  ctx.fill();

  // Golden star emblem on flag
  ctx.fillStyle = '#fde047';
  drawStarShape(ctx, x - 24, flagY + 21 + wave * 0.22, 5, 9, 4.2);
  ctx.fill();
  ctx.restore();

  // Golden finial orb at pole top
  const og = ctx.createRadialGradient(x - 4, topY - 8, 2, x, topY - 4, 15);
  og.addColorStop(0, '#fef9c3');
  og.addColorStop(0.45, '#facc15');
  og.addColorStop(1, '#a16207');
  ctx.fillStyle = og;
  ctx.beginPath();
  ctx.arc(x, topY - 4, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#713f12';
  ctx.stroke();
}

function drawCastle(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  groundY: number,
  flagOffset: number,
  time: number
): void {
  const baseW = 240;
  const baseH = 140;
  const topW = 144;
  const topH = 86;

  // Main stone castle body
  const sg = ctx.createLinearGradient(centerX - baseW / 2, groundY - baseH, centerX + baseW / 2, groundY);
  sg.addColorStop(0, '#cbd5e1');
  sg.addColorStop(0.5, '#94a3b8');
  sg.addColorStop(1, '#64748b');
  ctx.fillStyle = sg;
  ctx.fillRect(centerX - baseW / 2, groundY - baseH, baseW, baseH);

  // Subtle brick lines on lower castle
  ctx.strokeStyle = 'rgba(51,65,85,0.28)';
  ctx.lineWidth = 2;
  for (let row = 0; row < 5; row++) {
    const ry = groundY - baseH + row * 28;
    ctx.beginPath();
    ctx.moveTo(centerX - baseW / 2, ry);
    ctx.lineTo(centerX + baseW / 2, ry);
    ctx.stroke();
    const offset = row % 2 === 0 ? 0 : 22;
    for (let bx = centerX - baseW / 2 + offset; bx < centerX + baseW / 2; bx += 44) {
      ctx.beginPath();
      ctx.moveTo(bx, ry);
      ctx.lineTo(bx, ry + 28);
      ctx.stroke();
    }
  }

  // Lower battlements
  for (let i = 0; i < 7; i++) {
    const mx = centerX - baseW / 2 + i * 36;
    ctx.fillStyle = i % 2 === 0 ? '#cbd5e1' : '#94a3b8';
    ctx.fillRect(mx, groundY - baseH - 22, 24, 24);
    ctx.fillStyle = '#475569';
    ctx.fillRect(mx, groundY - baseH - 22, 24, 4);
  }

  // Upper turret tower
  ctx.fillStyle = sg;
  ctx.fillRect(centerX - topW / 2, groundY - baseH - topH, topW, topH);
  // Upper battlements
  for (let i = 0; i < 5; i++) {
    const mx = centerX - topW / 2 + i * 31;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(mx, groundY - baseH - topH - 20, 20, 22);
    ctx.fillStyle = '#475569';
    ctx.fillRect(mx, groundY - baseH - topH - 20, 20, 4);
  }

  // Roof red trim / banner windows
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(centerX - 38, groundY - baseH - 60, 20, 32);
  ctx.fillRect(centerX + 18, groundY - baseH - 60, 20, 32);

  // Dark arched grand entrance door
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(centerX, groundY - 54, 34, Math.PI, 0);
  ctx.lineTo(centerX + 34, groundY);
  ctx.lineTo(centerX - 34, groundY);
  ctx.closePath();
  ctx.fill();

  // Warm golden stone arch trim
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(centerX, groundY - 54, 37, Math.PI, 0);
  ctx.stroke();

  // Victory flag rising above the castle
  if (flagOffset > 0.01) {
    const fy = groundY - baseH - topH - 18 - flagOffset * 58;
    ctx.fillStyle = '#475569';
    ctx.fillRect(centerX - 2.5, fy, 5, 62);
    const wave = Math.sin(time * 7) * 4;
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.moveTo(centerX + 2, fy + 2);
    ctx.lineTo(centerX + 46, fy + 14 + wave * 0.5);
    ctx.lineTo(centerX + 2, fy + 26);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde047';
    drawStarShape(ctx, centerX + 19, fy + 14, 5, 6.5, 3);
    ctx.fill();
  }
}

function drawPlayer(
  ctx: CanvasRenderingContext2D,
  p: Player,
  facePack: FaceSpritePack,
  hatEnabled: boolean,
  time: number
): void {
  // Damage invulnerability flicker
  if (p.invulnTimer > 0 && !p.dead && Math.floor(time * 18) % 2 === 0) {
    ctx.save();
    ctx.globalAlpha = 0.45;
  } else {
    ctx.save();
  }

  const isSuper = p.power === 'super' || p.power === 'fire';
  const isFire = p.power === 'fire';
  const starActive = p.starTimer > 0;

  // Pivot around player's feet center
  const footX = p.x + p.w / 2;
  const footY = p.y + p.h;

  ctx.translate(footX, footY);

  // Star invincibility radiant halo
  if (starActive && !p.dead) {
    const hue = (time * 360) % 360;
    const aura = ctx.createRadialGradient(0, -p.h * 0.55, 8, 0, -p.h * 0.55, p.h * 0.95);
    aura.addColorStop(0, `hsla(${hue}, 95%, 65%, 0.42)`);
    aura.addColorStop(1, `hsla(${(hue + 90) % 360}, 95%, 60%, 0)`);
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -p.h * 0.55, p.h * 0.95, 0, Math.PI * 2);
    ctx.fill();
  } else if (isFire && !p.dead) {
    const aura = ctx.createRadialGradient(0, -p.h * 0.52, 6, 0, -p.h * 0.52, p.h * 0.72);
    aura.addColorStop(0, 'rgba(251,146,60,0.22)');
    aura.addColorStop(1, 'rgba(251,146,60,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -p.h * 0.52, p.h * 0.72, 0, Math.PI * 2);
    ctx.fill();
  }

  // Contact ground shadow
  if (p.onGround && !p.dead) {
    ctx.fillStyle = 'rgba(15,28,18,0.28)';
    ctx.beginPath();
    ctx.ellipse(0, 2, p.w * 0.52, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grow/shrink bounce shimmer
  const growScale =
    p.growAnimTimer > 0 ? 1 + Math.sin(p.growAnimTimer * 28) * 0.14 : 1;

  ctx.scale(p.squashX * growScale, p.squashY * growScale);

  // Subtle lean forward when running fast
  const lean = p.dead ? 0 : (p.vx / 420) * 0.11;
  ctx.rotate(lean);

  const facing = p.facing;
  const moving = Math.abs(p.vx) > 25;
  const legSwing = !p.onGround
    ? 0.55
    : moving
    ? Math.sin(p.runCycle) * 0.72
    : 0;
  const armSwing = !p.onGround
    ? -0.95
    : moving
    ? -Math.sin(p.runCycle) * 0.65
    : 0;
  const bob = p.onGround && moving ? Math.abs(Math.cos(p.runCycle)) * 4 : Math.sin(time * 3.5) * 1.1;

  // Color palette matches the user's actual maroon hoodie in the uploaded photo!
  const hoodieMain = isFire ? '#f8fafc' : starActive ? `hsl(${(time * 420) % 360}, 78%, 45%)` : '#881337';
  const hoodieShade = isFire ? '#cbd5e1' : '#580a22';
  const overallMain = isFire ? '#b91c1c' : '#1d4ed8';
  const overallShade = isFire ? '#7f1d1d' : '#1e3a8a';

  const bodyScale = isSuper ? 0.92 : 0.72;

  // ---- BODY (flipped horizontally when facing left) ----
  ctx.save();
  ctx.scale(facing, 1);

  // Back arm
  drawLimbArm(ctx, -4 * bodyScale, -28 * bodyScale - bob, -armSwing, hoodieMain, bodyScale);

  // Back leg
  drawLimbLeg(ctx, -4 * bodyScale, -16 * bodyScale, -legSwing, overallShade, '#5c3219', bodyScale);

  // Front leg
  drawLimbLeg(ctx, 4 * bodyScale, -16 * bodyScale, legSwing, overallMain, '#7c4322', bodyScale);

  // Torso (maroon hoodie + denim overalls)
  ctx.save();
  ctx.translate(0, -28 * bodyScale - bob);

  // Hoodie torso
  ctx.fillStyle = hoodieMain;
  roundRect(ctx, -16 * bodyScale, -15 * bodyScale, 32 * bodyScale, 28 * bodyScale, 11 * bodyScale);
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = '#2d1119';
  ctx.stroke();

  // Blue denim overalls lower body & straps
  ctx.fillStyle = overallMain;
  roundRect(ctx, -15 * bodyScale, -1 * bodyScale, 30 * bodyScale, 16 * bodyScale, 8 * bodyScale);
  ctx.fill();
  ctx.fillRect(-11 * bodyScale, -12 * bodyScale, 6 * bodyScale, 13 * bodyScale);
  ctx.fillRect(5 * bodyScale, -12 * bodyScale, 6 * bodyScale, 13 * bodyScale);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = '#172554';
  ctx.stroke();

  // Golden brass overall buttons
  ctx.fillStyle = '#fde047';
  for (const bx of [-7.5 * bodyScale, 7.5 * bodyScale]) {
    ctx.beginPath();
    ctx.arc(bx, -2 * bodyScale, 2.8 * bodyScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 1;
    ctx.strokeStyle = '#a16207';
    ctx.stroke();
  }

  // Hoodie collar fold under chin (ties naturally into the real photo's maroon hoodie!)
  ctx.fillStyle = hoodieShade;
  ctx.beginPath();
  ctx.ellipse(0, -14 * bodyScale, 15 * bodyScale, 5.5 * bodyScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Front arm (with iconic crisp white glove!)
  drawLimbArm(ctx, 4 * bodyScale, -29 * bodyScale - bob, armSwing, hoodieMain, bodyScale);

  ctx.restore(); // end body flip

  // ---- HEAD (Real photo face — generous size at exact natural aspect ratio!) ----
  const headW = isSuper ? 54 : 46;
  const headH = isSuper ? 75 : 64;
  const headCenterY = -(isSuper ? 35 : 27) - bob - headH * 0.4;

  ctx.save();
  ctx.translate(0, headCenterY);

  // Flip face gently with direction so he looks where he runs
  ctx.scale(facing, 1);

  // Soft back halo for crystal-clear legibility against dark bricks/pipes
  ctx.shadowColor = starActive ? '#fde047' : 'rgba(255,255,255,0.48)';
  ctx.shadowBlur = starActive ? 14 : 7;

  const sprite = p.invulnTimer > 0.7 && !p.dead ? facePack.hurtCanvas : facePack.headCanvas;
  ctx.drawImage(sprite, -headW / 2, -headH / 2, headW, headH);
  ctx.shadowBlur = 0;

  if (hatEnabled) {
    drawHeroCap(ctx, headW * 1.02, headH * 0.88, isFire);
  }

  ctx.restore();
  ctx.restore();
}

function drawLimbLeg(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  pantsColor: string,
  bootColor: string,
  s: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Leg
  ctx.fillStyle = pantsColor;
  roundRect(ctx, -5.5 * s, 0, 11 * s, 14 * s, 4 * s);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#172554';
  ctx.stroke();
  // Boot
  ctx.fillStyle = bootColor;
  roundRect(ctx, -6 * s, 10 * s, 16 * s, 8.5 * s, 4 * s);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#361b0b';
  ctx.stroke();
  // Boot sole highlight
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(-3 * s, 11.5 * s, 9 * s, 2 * s);
  ctx.restore();
}

function drawLimbArm(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  sleeveColor: string,
  s: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  // Sleeve
  ctx.fillStyle = sleeveColor;
  roundRect(ctx, -4.5 * s, -4 * s, 9 * s, 16 * s, 4.5 * s);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#2d1119';
  ctx.stroke();
  // White glove
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 13 * s, 5.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#334155';
  ctx.stroke();
  ctx.restore();
}

function drawEnemy(ctx: CanvasRenderingContext2D, e: Enemy, time: number): void {
  ctx.save();
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h;

  ctx.translate(cx, cy);
  if (e.flipped) {
    ctx.translate(0, -e.h / 2);
    ctx.scale(1, -1);
    ctx.translate(0, e.h / 2);
  }

  if (e.kind === 'goomba') {
    if (e.squished) {
      // Pancake squished frame
      ctx.fillStyle = '#8b4513';
      ctx.beginPath();
      ctx.ellipse(0, -8, 25, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#3e1a08';
      ctx.stroke();
      ctx.fillStyle = '#fde6c4';
      ctx.fillRect(-10, -8, 20, 4);
      ctx.restore();
      return;
    }

    const waddle = Math.sin(e.animTime * 9) * 3;
    const step = Math.sin(e.animTime * 9) * 4;

    // Contact shadow
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 21, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Waddling feet
    ctx.fillStyle = '#3e1f10';
    ctx.beginPath();
    ctx.ellipse(-10 + step, -6, 9, 6.5, 0, 0, Math.PI * 2);
    ctx.ellipse(10 - step, -6, 9, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cream stem body
    ctx.fillStyle = '#f5d9b5';
    roundRect(ctx, -12, -26, 24, 18, 6);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#431f0a';
    ctx.stroke();

    // Domed sculpted mushroom cap
    ctx.save();
    ctx.translate(0, -24 + waddle * 0.25);
    const cg = ctx.createRadialGradient(-7, -14, 3, 0, -6, 26);
    cg.addColorStop(0, '#c26e37');
    cg.addColorStop(0.65, '#8c4419');
    cg.addColorStop(1, '#5c280c');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.bezierCurveTo(-24, -18, -12, -26, 0, -26);
    ctx.bezierCurveTo(12, -26, 24, -18, 22, 6);
    ctx.quadraticCurveTo(0, 12, -22, 6);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#3a1706';
    ctx.stroke();

    // Subtle specular cap sheen
    ctx.fillStyle = 'rgba(255,235,205,0.28)';
    ctx.beginPath();
    ctx.ellipse(-8, -14, 6, 3.2, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Expressive angry eyes & brows
    for (const side of [-1, 1]) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(side * 7.5, -2, 5.2, 6.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2d1407';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#1a0a02';
      ctx.beginPath();
      ctx.arc(side * 6, -1.2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      // Eyebrow
      ctx.strokeStyle = '#2d1407';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(side * 13, -10);
      ctx.lineTo(side * 2.5, -6);
      ctx.stroke();
    }
    ctx.restore();
  } else {
    // Koopa Troopa (emerald turtle)
    if (e.shell) {
      const spinX = e.shellMoving ? Math.sin(time * 24) * 5 : 0;
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.ellipse(0, 1, 21, 5, 0, 0, Math.PI * 2);
      ctx.fill();

      const shg = ctx.createRadialGradient(-5, -22, 3, 0, -14, 24);
      shg.addColorStop(0, '#86efac');
      shg.addColorStop(0.55, '#16a34a');
      shg.addColorStop(1, '#14532d');
      ctx.fillStyle = shg;
      ctx.beginPath();
      ctx.ellipse(0, -15, 22, 16, 0, Math.PI, 0, false);
      ctx.lineTo(22, -7);
      ctx.quadraticCurveTo(0, -1, -22, -7);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = '#0c3b1b';
      ctx.stroke();

      // Cream belly rim
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-19, -9, 38, 6);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-19, -9, 38, 6);

      // Shell ridge stripes
      ctx.strokeStyle = '#dcfce7';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(spinX - 8, -28);
      ctx.quadraticCurveTo(spinX, -18, spinX - 6, -9);
      ctx.moveTo(spinX + 8, -28);
      ctx.quadraticCurveTo(spinX, -18, spinX + 6, -9);
      ctx.stroke();
      ctx.restore();
      return;
    }

    ctx.scale(e.facing, 1);
    const step = Math.sin(e.animTime * 8) * 4;
    const bob = Math.abs(Math.cos(e.animTime * 8)) * 2.5;

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 1, 19, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Boots
    ctx.fillStyle = '#15803d';
    ctx.beginPath();
    ctx.ellipse(-6 + step, -5, 8, 5, 0, 0, Math.PI * 2);
    ctx.ellipse(7 - step, -5, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Shell on back
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.ellipse(-5, -24 - bob, 16, 18, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#0c3b1b';
    ctx.stroke();

    // Shell belly yellow plate
    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.ellipse(4, -22 - bob, 11, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Turtle head
    ctx.save();
    ctx.translate(10, -42 - bob);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(2, 0, 11, 13, 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#713f12';
    ctx.stroke();
    // Eye
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(6, -3, 4.2, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(7.5, -2.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawItem(ctx: CanvasRenderingContext2D, item: Item, time: number): void {
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;

  ctx.save();
  ctx.translate(cx, cy);

  if (item.kind === 'coin') {
    const spin = Math.cos(time * 5.8 + item.x * 0.05);
    const bob = Math.sin(time * 4 + item.x * 0.05) * 4;
    ctx.translate(0, bob);

    // Subtle sparkle glow
    ctx.fillStyle = 'rgba(253,224,71,0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();

    const w = Math.max(4, Math.abs(spin) * 14);
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.ellipse(0, 0, w + 1.5, 17, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(0, 0, w, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    if (w > 7) {
      ctx.strokeStyle = '#fef9c3';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, w * 0.58, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (item.kind === 'mushroom' || item.kind === 'oneup') {
    const isOneUp = item.kind === 'oneup';
    // Stem
    ctx.fillStyle = '#fef3c7';
    roundRect(ctx, -10, -2, 20, 19, 6);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#78350f';
    ctx.stroke();
    // Cute eyes on stem
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-5, 3, 2.5, 6);
    ctx.fillRect(2.5, 3, 2.5, 6);
    // Glossy cap
    ctx.fillStyle = isOneUp ? '#16a34a' : '#dc2626';
    ctx.beginPath();
    ctx.moveTo(-21, 2);
    ctx.bezierCurveTo(-22, -20, -10, -22, 0, -22);
    ctx.bezierCurveTo(10, -22, 22, -20, 21, 2);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isOneUp ? '#0c3b1b' : '#7f1d1d';
    ctx.stroke();
    // White spots
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, -11, 5.5, 0, Math.PI * 2);
    ctx.arc(-11, -5, 4.2, 0, Math.PI * 2);
    ctx.arc(11, -5, 4.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'flower') {
    // Stem & leaves
    ctx.fillStyle = '#16a34a';
    ctx.fillRect(-3, 0, 6, 17);
    ctx.beginPath();
    ctx.ellipse(-9, 10, 8, 4.5, -0.4, 0, Math.PI * 2);
    ctx.ellipse(9, 10, 8, 4.5, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Pulsing fire blossom
    const pulse = 1 + Math.sin(time * 9) * 0.08;
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ea580c';
    ctx.beginPath();
    ctx.ellipse(0, -6, 19, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#7c2d12';
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.ellipse(0, -6, 13, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(0, -6, 6, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (item.kind === 'star') {
    ctx.rotate(Math.sin(time * 7) * 0.25);
    const hue = (time * 320) % 360;
    ctx.fillStyle = `hsla(${hue}, 95%, 65%, 0.35)`;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    drawStarShape(ctx, 0, 0, 5, 20, 9);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#92400e';
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-5, -4, 2.8, 7);
    ctx.fillRect(2.5, -4, 2.8, 7);
  }

  ctx.restore();
}

function drawCoinPop(ctx: CanvasRenderingContext2D, cp: CoinPop, time: number): void {
  const spin = Math.cos(time * 22);
  const w = Math.max(3.5, Math.abs(spin) * 12);
  ctx.save();
  ctx.translate(cp.x, cp.y);
  ctx.globalAlpha = Math.max(0, 1 - cp.life / cp.maxLife);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.ellipse(0, 0, w, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#b45309';
  ctx.stroke();
  ctx.restore();
}

function drawFireball(ctx: CanvasRenderingContext2D, fb: Fireball): void {
  ctx.save();
  ctx.translate(fb.x, fb.y);
  ctx.rotate(fb.rot);
  const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, fb.r + 3);
  grad.addColorStop(0, '#fef9c3');
  grad.addColorStop(0.5, '#f97316');
  grad.addColorStop(1, '#dc2626');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, fb.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawBrickParticles(
  ctx: CanvasRenderingContext2D,
  list: BrickParticle[]
): void {
  for (const p of list) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
    ctx.strokeStyle = '#5c2410';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-p.size / 2, -p.size / 2, p.size, p.size);
    ctx.restore();
  }
}

function drawFxParticles(ctx: CanvasRenderingContext2D, list: FxParticle[]): void {
  for (const p of list) {
    const t = p.life / p.maxLife;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - t);
    if (p.shape === 'star') {
      ctx.fillStyle = p.color;
      drawStarShape(ctx, 0, 0, 4, p.size * (1 - t * 0.4), p.size * 0.35);
      ctx.fill();
    } else if (p.shape === 'ring') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 3 * (1 - t);
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1 + t * 2.1), 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (p.shape === 'smoke' ? 1 + t * 0.8 : 1 - t * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloatingTexts(
  ctx: CanvasRenderingContext2D,
  list: FloatingText[]
): void {
  for (const ft of list) {
    const t = ft.life / ft.maxLife;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - t * t);
    ctx.font = ft.big
      ? '800 22px "Bricolage Grotesque", sans-serif'
      : '700 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(15,23,42,0.75)';
    ctx.strokeText(ft.text, ft.x, ft.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, ft.x, ft.y);
    ctx.restore();
  }
}

function drawStarShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
): void {
  ctx.beginPath();
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const ang = (i * Math.PI) / spikes - Math.PI / 2;
    const px = cx + Math.cos(ang) * r;
    const py = cy + Math.sin(ang) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}
