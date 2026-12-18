// The supplied movement sheets are 3×3 in reading order. All frames have
// one transparent pixel below their baseline. The Duskull clips share a scale
// and origin so entering or leaving a lunge doesn't resize the sprite.
function sheet(
  name: string,
  frameWidth: number,
  frameHeight: number,
  visibleWidth: number,
  visibleHeight: number,
  frames: 1 | 9,
  facing: -1 | 1,
) {
  return {
    file: `actors/enemies/${name}.webp`,
    frameWidth,
    frameHeight,
    visibleWidth,
    visibleHeight,
    frames,
    facing,
  };
}

export const enemyArt = {
  Beedrill: sheet('beedrill', 96, 98, 94, 96, 1, -1),
  Butterfree: sheet('butterfree', 106, 98, 104, 96, 1, 1),
  Delibird: sheet('delibird', 91, 98, 89, 96, 9, 1),
  Duskull: sheet('duskull', 99, 98, 72, 96, 9, 1),
  DuskullAttack: sheet('duskull-attack', 99, 98, 76, 96, 9, 1),
  DuskullDefeat: sheet('duskull-defeat', 99, 98, 73, 96, 9, 1),
  Froslass: sheet('froslass', 65, 98, 63, 96, 9, 1),
  Gastly: sheet('gastly', 112, 98, 110, 96, 9, 1),
  Golbat: sheet('golbat', 103, 98, 101, 96, 1, 1),
  Haunter: sheet('haunter', 91, 98, 89, 96, 9, 1),
  Krabby: sheet('krabby', 200, 128, 198, 126, 1, 1),
  Magcargo: sheet('magcargo', 115, 98, 113, 96, 9, 1),
  Magmar: sheet('magmar', 95, 98, 93, 96, 9, 1),
  Pelipper: sheet('pelipper', 116, 98, 114, 96, 1, 1),
  Sableye: sheet('sableye', 122, 149, 112, 147, 9, 1),
  Scyther: sheet('scyther', 98, 98, 96, 96, 1, 1),
  Slugma: sheet('slugma', 99, 98, 97, 96, 9, 1),
  Snover: sheet('snover', 101, 98, 99, 96, 9, 1),
  Wingull: sheet('wingull', 144, 82, 142, 80, 1, 1),
  Zubat: sheet('zubat', 123, 98, 121, 96, 1, 1),
};

export type EnemyArtKey = keyof typeof enemyArt;
