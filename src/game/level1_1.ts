import { BgCloud, BgProp, LevelData, TileType } from './types';

export const TILE_SIZE = 48;
export const LEVEL_WIDTH = 212;
export const LEVEL_HEIGHT = 15;

export function getTile(level: LevelData, tx: number, ty: number): TileType {
  if (tx < 0 || tx >= level.width) return TileType.HardBlock;
  if (ty < 0) return TileType.Empty;
  if (ty >= level.height) return TileType.Empty;
  return level.tiles[ty * level.width + tx] as TileType;
}

export function setTile(
  level: LevelData,
  tx: number,
  ty: number,
  tile: TileType
): void {
  if (tx < 0 || tx >= level.width || ty < 0 || ty >= level.height) return;
  level.tiles[ty * level.width + tx] = tile;
}

export function isSolidTile(tile: TileType): boolean {
  return tile !== TileType.Empty && tile !== TileType.HiddenOneUp;
}

export function createWorld1_1(): LevelData {
  const tiles = new Array<number>(LEVEL_WIDTH * LEVEL_HEIGHT).fill(TileType.Empty);

  const put = (tx: number, ty: number, tile: TileType) => {
    if (tx >= 0 && tx < LEVEL_WIDTH && ty >= 0 && ty < LEVEL_HEIGHT) {
      tiles[ty * LEVEL_WIDTH + tx] = tile;
    }
  };

  const putGround = (startX: number, endX: number) => {
    for (let x = startX; x <= endX; x++) {
      put(x, 13, TileType.Ground);
      put(x, 14, TileType.Ground);
    }
  };

  const putPipe = (x: number, height: number) => {
    const topY = 13 - height;
    put(x, topY, TileType.PipeTopLeft);
    put(x + 1, topY, TileType.PipeTopRight);
    for (let y = topY + 1; y < 13; y++) {
      put(x, y, TileType.PipeBodyLeft);
      put(x + 1, y, TileType.PipeBodyRight);
    }
  };

  const putRow = (x1: number, x2: number, y: number, tile: TileType) => {
    for (let x = x1; x <= x2; x++) put(x, y, tile);
  };

  // Ground segments (with classic 3 World 1-1 pit gaps)
  putGround(0, 68);
  putGround(71, 85);
  putGround(89, 152);
  putGround(155, LEVEL_WIDTH - 1);

  // Iconic opening block cluster
  put(16, 9, TileType.QuestionCoin);
  put(20, 9, TileType.Brick);
  put(21, 9, TileType.QuestionPower);
  put(22, 9, TileType.Brick);
  put(23, 9, TileType.QuestionCoin);
  put(24, 9, TileType.Brick);
  put(22, 5, TileType.QuestionCoin);

  // Classic 4 ascending warp pipes
  putPipe(28, 2);
  putPipe(38, 3);
  putPipe(46, 4);
  putPipe(57, 4);

  // Hidden 1-UP block before first pit
  put(64, 8, TileType.HiddenOneUp);

  // After pit 1: power-up + high sky brick bridge
  put(77, 9, TileType.Brick);
  put(78, 9, TileType.QuestionPower);
  put(79, 9, TileType.Brick);
  putRow(80, 87, 5, TileType.Brick);

  // After pit 2: upper coin brick row + multi-coin brick + star block
  putRow(91, 93, 5, TileType.Brick);
  put(94, 5, TileType.QuestionCoin);
  put(94, 9, TileType.Brick); // multi-coin brick

  put(100, 9, TileType.Brick);
  put(101, 9, TileType.QuestionStar); // Invincibility Star!

  put(106, 9, TileType.QuestionCoin);
  put(109, 9, TileType.QuestionCoin);
  put(112, 9, TileType.QuestionCoin);
  put(109, 5, TileType.QuestionPower);

  put(118, 9, TileType.Brick);
  putRow(121, 123, 5, TileType.Brick);

  put(128, 5, TileType.Brick);
  put(129, 5, TileType.QuestionCoin);
  put(130, 5, TileType.QuestionCoin);
  put(131, 5, TileType.Brick);
  put(129, 9, TileType.Brick);
  put(130, 9, TileType.Brick);

  // Staircase pair 1
  for (let i = 0; i < 4; i++) {
    for (let h = 0; h <= i; h++) {
      put(134 + i, 12 - h, TileType.HardBlock);
    }
  }
  for (let i = 0; i < 4; i++) {
    for (let h = 0; h < 4 - i; h++) {
      put(140 + i, 12 - h, TileType.HardBlock);
    }
  }

  // Staircase pair 2 flanking pit 3
  for (let i = 0; i < 4; i++) {
    for (let h = 0; h <= i; h++) {
      put(148 + i, 12 - h, TileType.HardBlock);
    }
  }
  for (let h = 0; h < 4; h++) {
    put(152, 12 - h, TileType.HardBlock);
  }
  for (let i = 0; i < 4; i++) {
    for (let h = 0; h < 4 - i; h++) {
      put(155 + i, 12 - h, TileType.HardBlock);
    }
  }

  // Final pipes and brick cluster
  putPipe(163, 2);
  put(168, 9, TileType.Brick);
  put(169, 9, TileType.Brick);
  put(170, 9, TileType.QuestionCoin);
  put(171, 9, TileType.Brick);
  putPipe(179, 2);

  // Grand final 8-step ascending staircase
  for (let i = 0; i < 8; i++) {
    for (let h = 0; h <= i; h++) {
      put(181 + i, 12 - h, TileType.HardBlock);
    }
  }
  for (let h = 0; h < 8; h++) {
    put(189, 12 - h, TileType.HardBlock);
  }

  // Flagpole pedestal
  put(198, 12, TileType.HardBlock);

  // Multi-coin bricks
  const brickCoins: Record<string, number> = {
    '94,9': 5,
    '22,9': 1,
    '169,9': 2,
  };

  // Classic World 1-1 enemy placements (Goombas & Koopa Troopa)
  const enemies: LevelData['enemies'] = [
    { kind: 'goomba', tx: 22, ty: 12 },
    { kind: 'goomba', tx: 40, ty: 12 },
    { kind: 'goomba', tx: 51, ty: 12 },
    { kind: 'goomba', tx: 52.8, ty: 12 },
    { kind: 'goomba', tx: 80, ty: 4 },
    { kind: 'goomba', tx: 82, ty: 4 },
    { kind: 'goomba', tx: 97, ty: 12 },
    { kind: 'goomba', tx: 98.7, ty: 12 },
    { kind: 'koopa', tx: 107, ty: 12 },
    { kind: 'goomba', tx: 114, ty: 12 },
    { kind: 'goomba', tx: 115.6, ty: 12 },
    { kind: 'goomba', tx: 124, ty: 12 },
    { kind: 'goomba', tx: 125.6, ty: 12 },
    { kind: 'goomba', tx: 129.5, ty: 4 },
    { kind: 'goomba', tx: 174, ty: 12 },
    { kind: 'goomba', tx: 175.6, ty: 12 },
  ];

  // Extra gleaming floating coins to guide sightlines & reward exploration
  const worldCoins: LevelData['worldCoins'] = [
    { tx: 16, ty: 7.5 },
    { tx: 33, ty: 9.2 },
    { tx: 34, ty: 8.6 },
    { tx: 35, ty: 9.2 },
    { tx: 51.5, ty: 8.2 },
    { tx: 52.5, ty: 8.2 },
    { tx: 69.5, ty: 8.8 },
    { tx: 70.5, ty: 8.8 },
    { tx: 81, ty: 3.4 },
    { tx: 82.5, ty: 3.4 },
    { tx: 84, ty: 3.4 },
    { tx: 85.5, ty: 3.4 },
    { tx: 87, ty: 3.4 },
    { tx: 108.5, ty: 3.4 },
    { tx: 109.5, ty: 3.4 },
    { tx: 121, ty: 3.4 },
    { tx: 122, ty: 3.4 },
    { tx: 123, ty: 3.4 },
    { tx: 153.5, ty: 6.2 },
    { tx: 154.5, ty: 6.2 },
    { tx: 165, ty: 9.5 },
    { tx: 166, ty: 9.5 },
    { tx: 185, ty: 6.4 },
    { tx: 186, ty: 5.4 },
    { tx: 187, ty: 4.4 },
  ];

  // Layered clouds
  const clouds: BgCloud[] = [];
  for (let i = 0; i < 34; i++) {
    const layer = i % 2;
    clouds.push({
      x: i * 330 + (i % 3) * 85,
      y: layer === 0 ? 74 + (i % 4) * 34 : 138 + (i % 3) * 38,
      scale: layer === 0 ? 0.78 + (i % 3) * 0.14 : 1.05 + (i % 2) * 0.28,
      speed: layer === 0 ? 7 + (i % 3) * 2.5 : 14 + (i % 3) * 3,
      layer,
    });
  }

  // Rolling hills, bushes & wildflowers lining World 1-1
  const props: BgProp[] = [];
  const groundY = 13 * TILE_SIZE;
  for (let bx = 0; bx < LEVEL_WIDTH; bx += 48) {
    props.push({ kind: 'hillLarge', x: bx * TILE_SIZE, y: groundY, scale: 1 });
    props.push({
      kind: 'hillSmall',
      x: (bx + 16) * TILE_SIZE,
      y: groundY,
      scale: 0.96,
    });
    props.push({
      kind: 'bushLarge',
      x: (bx + 11.5) * TILE_SIZE,
      y: groundY,
      scale: 1,
    });
    props.push({
      kind: 'bushSmall',
      x: (bx + 23.5) * TILE_SIZE,
      y: groundY,
      scale: 0.95,
    });
    props.push({
      kind: 'bushMedium',
      x: (bx + 41.5) * TILE_SIZE,
      y: groundY,
      scale: 1,
    });
    props.push({
      kind: 'flowerPatch',
      x: (bx + 6.2) * TILE_SIZE,
      y: groundY,
      scale: 1,
    });
    props.push({
      kind: 'flowerPatch',
      x: (bx + 34.4) * TILE_SIZE,
      y: groundY,
      scale: 1.05,
    });
  }

  return {
    width: LEVEL_WIDTH,
    height: LEVEL_HEIGHT,
    tileSize: TILE_SIZE,
    tiles,
    brickCoins,
    enemies,
    worldCoins,
    flagX: 198 * TILE_SIZE + TILE_SIZE / 2,
    flagTopY: 3 * TILE_SIZE,
    flagBottomY: 12 * TILE_SIZE,
    castleX: 204.5 * TILE_SIZE,
    castleGroundY: groundY,
    clouds,
    props,
    spawnX: 3.5 * TILE_SIZE,
    spawnY: 13 * TILE_SIZE,
  };
}
