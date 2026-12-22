export type GameState =
  | 'TITLE_MENU'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER';

export type PowerState = 'small' | 'super' | 'fire';

export const enum TileType {
  Empty = 0,
  Ground = 1,
  Brick = 2,
  QuestionCoin = 3,
  QuestionPower = 4,
  QuestionStar = 5,
  QuestionOneUp = 6,
  UsedBlock = 7,
  HardBlock = 8,
  PipeTopLeft = 9,
  PipeTopRight = 10,
  PipeBodyLeft = 11,
  PipeBodyRight = 12,
  HiddenOneUp = 13,
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  facing: 1 | -1;
  onGround: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  jumpHoldTimer: number;
  power: PowerState;
  invulnTimer: number;
  starTimer: number;
  growAnimTimer: number;
  fireCooldown: number;
  runCycle: number;
  skidding: boolean;
  squashX: number;
  squashY: number;
  dead: boolean;
  deathTimer: number;
  flagSliding: boolean;
  flagWalkingToCastle: boolean;
  enteredCastle: boolean;
  stompCombo: number;
  lastStepDust: number;
}

export type EnemyKind = 'goomba' | 'koopa';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  alive: boolean;
  active: boolean;
  squished: boolean;
  squishTimer: number;
  shell: boolean;
  shellMoving: boolean;
  flipped: boolean;
  animTime: number;
  facing: 1 | -1;
}

export type ItemKind = 'mushroom' | 'flower' | 'star' | 'oneup' | 'coin';

export interface Item {
  id: number;
  kind: ItemKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  emerging: boolean;
  emergeTargetY: number;
  collected: boolean;
  animTime: number;
}

export interface Fireball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  bounces: number;
  life: number;
  rot: number;
}

export interface BrickParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vrot: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface FxParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  shape: 'circle' | 'spark' | 'star' | 'smoke' | 'ring';
  gravity: number;
}

export interface CoinPop {
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  startY: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  big?: boolean;
}

export interface BlockBump {
  tx: number;
  ty: number;
  offsetY: number;
  timer: number;
  duration: number;
}

export interface BgCloud {
  x: number;
  y: number;
  scale: number;
  speed: number;
  layer: number;
}

export interface BgProp {
  kind: 'hillLarge' | 'hillSmall' | 'bushLarge' | 'bushMedium' | 'bushSmall' | 'flowerPatch';
  x: number;
  y: number;
  scale: number;
}

export interface Firework {
  x: number;
  y: number;
  color: string;
  timer: number;
  burst: boolean;
}

export interface LevelData {
  width: number;
  height: number;
  tileSize: number;
  tiles: number[];
  brickCoins: Record<string, number>;
  enemies: Array<{ kind: EnemyKind; tx: number; ty: number }>;
  worldCoins: Array<{ tx: number; ty: number }>;
  flagX: number;
  flagTopY: number;
  flagBottomY: number;
  castleX: number;
  castleGroundY: number;
  clouds: BgCloud[];
  props: BgProp[];
  spawnX: number;
  spawnY: number;
}

export interface HudSnapshot {
  state: GameState;
  score: number;
  highScore: number;
  coins: number;
  lives: number;
  timeLeft: number;
  power: PowerState;
  muted: boolean;
  hatEnabled: boolean;
  progress: number;
  timeBonus: number;
  stompCount: number;
  clearReason: 'flag' | null;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jump: boolean;
  run: boolean;
  fire: boolean;
}
