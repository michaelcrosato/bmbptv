// The contestant stage's colours and its marquee (legacy arcadeDrawEntrance 1594-1646, palette 1602). Its words are
// lines (stage.* in render.lines.data.ts); the marquee is the show's name, lettered as art.

export const STAGE_MARQUEE = ['BIG MONEY', 'BIG PRIZES TV'] as const; // lines-ok the show's name, as lettered art

export const STAGE_INK = {
  ink: '#07121b', blue: '#163bc8', bright: '#4168f0', pink: '#ed2998', gold: '#ffdb37', cream: '#fff0bd',
  outer: '#070f29', floor: '#162967', tileA: '#192f77', tileB: '#1c3480', tileTop: '#294695', fold: '#a91877',
  bulbOff: '#b98c27', boothShadow: '#080f30', boothInner: '#263f91', boothRail: '#778eec', emptyAccent: '#7088c9',
  emptyPlate: '#253c81', emptyPlateText: '#9caedc', emptyLamp: '#4760a0', openText: '#9babd7', stepStem: '#9a8144',
  carpet: '#7d246a', doorVoid: '#020814', doorSill: '#332341', doorStud: '#a17c36', shadow: '#090f3588',
} as const;
