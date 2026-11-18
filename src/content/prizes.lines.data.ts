// The merchandise prizes' names, shared by the game (pickups, the HUD) and Player records. Keyed by the prize key in
// lowercase (hotTub: prize.hottub.name).
export const PRIZE_LINES = {
  lines: {
    'prize.toaster.name': 'Toaster', 'prize.tv.name': 'Color TV', 'prize.dvd.name': 'DVD player',
    'prize.phone.name': 'Smart phone', 'prize.dishwasher.name': 'Dishwasher', 'prize.fridge.name': 'Fridge',
    'prize.hottub.name': 'Hot tub', 'prize.mower.name': 'Lawn mower', 'prize.couch.name': 'Couch',
    'prize.knives.name': 'Steak knives', 'prize.car.name': 'Car', 'prize.gift.name': 'Mystery prize',
  },
  max: {'prize.dishwasher.name': 14},
} as const;
