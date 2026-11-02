// Tuning for pickups: money/prize rewards, drop chances, the gold star, shields and the magnet.
// Money settings have their own Dev Mode tab so every value that changes winnings is in one place.
import {defineTuning} from '../../tuning/tuning-api.ts';

const MONEY = defineTuning('money', {
  cashDrop: {type: 'num', def: 0.16, min: 0, max: 1, step: 0.005, unit: '0–1', label: 'Cash drop chance',
    tab: 'money', group: 'Enemy drop chances', when: 'Next defeat', help: '0.16 means 16% per ordinary enemy.'},
  goldDrop: {type: 'num', def: 0.045, min: 0, max: 1, step: 0.005, unit: '0–1', label: 'Gold drop chance',
    tab: 'money', group: 'Enemy drop chances', when: 'Next defeat', help: '0.045 means 4.5% per ordinary enemy.'},
  prizeDrop: {type: 'num', def: 0.034, min: 0, max: 1, step: 0.001, unit: '0–1', label: 'Prize drop chance',
    tab: 'money', group: 'Enemy drop chances', when: 'Next defeat', help: '0.034 means 3.4% per ordinary enemy.'},
  cashValue: {type: 'num', def: 500, min: 0, max: 1000000, step: 50, unit: '$', label: 'Cash amount',
    tab: 'money', group: 'Money pickup amounts', when: 'Next pickup'},
  goldValue: {type: 'num', def: 1500, min: 0, max: 1000000, step: 50, unit: '$', label: 'Gold amount',
    tab: 'money', group: 'Money pickup amounts', when: 'Next pickup'},
  geomValue: {type: 'num', def: 65, min: 0, max: 1000000, step: 5, unit: '$', label: 'Geometry gem amount',
    tab: 'money', group: 'Money pickup amounts', when: 'Next pickup'},
  toasterValue: {type: 'num', def: 1000, min: 0, max: 1000000, step: 50, unit: '$', label: 'Toaster value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  tvValue: {type: 'num', def: 2500, min: 0, max: 1000000, step: 50, unit: '$', label: 'Color TV value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  dvdValue: {type: 'num', def: 1250, min: 0, max: 1000000, step: 50, unit: '$', label: 'DVD player value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  phoneValue: {type: 'num', def: 1800, min: 0, max: 1000000, step: 50, unit: '$', label: 'Smart phone value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  dishwasherValue: {type: 'num', def: 2200, min: 0, max: 1000000, step: 50, unit: '$', label: 'Dishwasher value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  fridgeValue: {type: 'num', def: 3000, min: 0, max: 1000000, step: 50, unit: '$', label: 'Fridge value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  hotTubValue: {type: 'num', def: 7500, min: 0, max: 1000000, step: 50, unit: '$', label: 'Hot tub value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  mowerValue: {type: 'num', def: 2000, min: 0, max: 1000000, step: 50, unit: '$', label: 'Lawn mower value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  couchValue: {type: 'num', def: 2800, min: 0, max: 1000000, step: 50, unit: '$', label: 'Couch value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  knivesValue: {type: 'num', def: 750, min: 0, max: 1000000, step: 50, unit: '$', label: 'Steak knives value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  carValue: {type: 'num', def: 20000, min: 0, max: 1000000, step: 100, unit: '$', label: 'Car value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  giftValue: {type: 'num', def: 5000, min: 0, max: 1000000, step: 50, unit: '$', label: 'Mystery prize value',
    tab: 'money', group: 'Prize amounts', when: 'Next pickup'},
  toasterWeight: {type: 'num', def: 22, min: 0, max: 100, step: 1, unit: '%', label: 'Toaster prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  tvWeight: {type: 'num', def: 12, min: 0, max: 100, step: 1, unit: '%', label: 'Color TV prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  dvdWeight: {type: 'num', def: 12, min: 0, max: 100, step: 1, unit: '%', label: 'DVD player prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  phoneWeight: {type: 'num', def: 8, min: 0, max: 100, step: 1, unit: '%', label: 'Smart phone prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  dishwasherWeight: {type: 'num', def: 7, min: 0, max: 100, step: 1, unit: '%', label: 'Dishwasher prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  fridgeWeight: {type: 'num', def: 6, min: 0, max: 100, step: 1, unit: '%', label: 'Fridge prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  hotTubWeight: {type: 'num', def: 3, min: 0, max: 100, step: 1, unit: '%', label: 'Hot tub prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  mowerWeight: {type: 'num', def: 7, min: 0, max: 100, step: 1, unit: '%', label: 'Lawn mower prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  couchWeight: {type: 'num', def: 9, min: 0, max: 100, step: 1, unit: '%', label: 'Couch prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  knivesWeight: {type: 'num', def: 13, min: 0, max: 100, step: 1, unit: '%', label: 'Steak knives prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
  carWeight: {type: 'num', def: 1, min: 0, max: 100, step: 1, unit: '%', label: 'Car prize share',
    tab: 'money', group: 'Prize drop mix', when: 'Next prize'},
});

const STAR = 'Invulnerability pickup';
const PICKUP = defineTuning('pickup', {
  invulnerabilityDrop: {type: 'num', def: 0.015, min: 0, max: 1, step: 0.005, unit: '0–1',
    label: 'Invulnerability drop chance', tab: 'player', group: STAR, when: 'Next defeat',
    help: '0.015 means a 1.5% chance per defeated enemy. This is separate from other drops. Wipes and chain ' +
      'reactions do not drop this item.'},
  pullSpeed: {type: 'num', def: 285, min: 20, max: 2000, step: 5, unit: 'units/s', label: 'Item pull speed',
    tab: 'player', group: 'Player settings',
    help: 'How fast items in magnet range fly to you (the jackpot is faster).'},
  pushSpeed: {type: 'num', def: 40, min: 0, max: 400, step: 5, unit: 'units/s', label: 'Negative pull push speed',
    tab: 'player', group: 'Player settings',
    help: 'With a Pull Range penalty of -25% or more, items near you drift away this fast (less for smaller ones).'},
});
const PLAYER = defineTuning('player', {
  magnet: {type: 'num', def: 1, min: 0, max: 10, step: 0.1, unit: '×', label: 'Prize attraction range multiplier',
    tab: 'player', group: 'Player settings'},
  shieldSeconds: {type: 'num', def: 12, min: 0, max: 600, step: 0.5, unit: 's', label: 'Shield pickup duration',
    tab: 'player', group: 'Player settings', when: 'Next pickup'},
});

export const MONEY_KEYS = MONEY.keys;
export const PRIZE_VALUE_KEYS = {
  toaster: MONEY.keys.toasterValue, tv: MONEY.keys.tvValue, dvd: MONEY.keys.dvdValue, phone: MONEY.keys.phoneValue,
  dishwasher: MONEY.keys.dishwasherValue, fridge: MONEY.keys.fridgeValue, hotTub: MONEY.keys.hotTubValue,
  mower: MONEY.keys.mowerValue, couch: MONEY.keys.couchValue, knives: MONEY.keys.knivesValue,
  car: MONEY.keys.carValue, gift: MONEY.keys.giftValue,
} as const;
export const PRIZE_WEIGHT_KEYS = {
  toaster: MONEY.keys.toasterWeight, tv: MONEY.keys.tvWeight, dvd: MONEY.keys.dvdWeight,
  phone: MONEY.keys.phoneWeight, dishwasher: MONEY.keys.dishwasherWeight, fridge: MONEY.keys.fridgeWeight,
  hotTub: MONEY.keys.hotTubWeight, mower: MONEY.keys.mowerWeight, couch: MONEY.keys.couchWeight,
  knives: MONEY.keys.knivesWeight, car: MONEY.keys.carWeight,
} as const;
export const MONEY_VALUE_KEYS = {
  cash: MONEY.keys.cashValue, gold: MONEY.keys.goldValue, geom: MONEY.keys.geomValue,
} as const;
export const PICKUP_KEYS = {...PICKUP.keys, ...PLAYER.keys};
export const PICKUP_TUNING = [...MONEY.decls, ...PICKUP.decls, ...PLAYER.decls];
