// The contestant stage's words and colours (legacy arcadeDrawEntrance 1594-1646, palette 1602).

export const STAGE_TEXT = {
  ready: 'CONTESTANTS, GET READY!', go: 'LET THE SHOW BEGIN!', next: 'NEXT: ', title: 'CONTESTANT STAGE',
  marquee: ['BIG MONEY', 'BIG PRIZES TV'], open: 'OPEN', door: 'ARENA >',
} as const;

export const STAGE_INK = {
  ink: '#07121b', blue: '#163bc8', bright: '#4168f0', pink: '#ed2998', gold: '#ffdb37', cream: '#fff0bd',
  outer: '#070f29', floor: '#162967', tileA: '#192f77', tileB: '#1c3480', tileTop: '#294695', fold: '#a91877',
  bulbOff: '#b98c27', boothShadow: '#080f30', boothInner: '#263f91', boothRail: '#778eec', emptyAccent: '#7088c9',
  emptyPlate: '#253c81', emptyPlateText: '#9caedc', emptyLamp: '#4760a0', openText: '#9babd7', stepStem: '#9a8144',
  carpet: '#7d246a', doorVoid: '#020814', doorSill: '#332341', doorStud: '#a17c36', shadow: '#090f3588',
} as const;
