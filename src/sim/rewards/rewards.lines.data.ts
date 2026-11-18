// The sponsor gifts' words (AI Hub Languages v1): the eight stats as gifts name them (boost.<id>.name, short, in
// capitals) and as sentences name them (boost.<id>.stat), a bonus's amount, the sponsors, the banner and notice when
// a gift is taken, the fans' gift after The House, and the room reward re-roll pad.
export const REWARD_LINES = {
  lines: {
    'boost.damage.name': 'DAMAGE', 'boost.damage.stat': 'Damage',
    'boost.rate.name': 'FIRE RATE', 'boost.rate.stat': 'Fire rate',
    'boost.ammo.name': 'GUN TIME', 'boost.ammo.stat': 'Weapon duration',
    'boost.speed.name': 'MOVE SPEED', 'boost.speed.stat': 'Movement speed',
    'boost.prize.name': 'PRIZES', 'boost.prize.stat': 'Prize value',
    'boost.specialization.name': 'SPECIALIST', 'boost.specialization.stat': 'Weapon specialization',
    'boost.luck.name': 'LUCK', 'boost.luck.stat': 'Luck',
    'boost.magnet.name': 'PULL RANGE', 'boost.magnet.stat': 'Item pull range',
    'gift.bonus.percent_up': '+{value}%',
    'gift.bonus.percent_down': '-{value}%',
    'gift.bonus.seconds_up': '+{value}s',
    'gift.bonus.seconds_down': '-{value}s',
    'gift.bonus.points_up': '+{value}',
    'gift.bonus.points_down': '-{value}',
    'gift.detail': '{bonus} {stat}',
    'gift.tier_label': 'TIER {tier} / {detail}',
    'gift.card.tier': 'TIER {tier}',
    'gift.taken_by': '{player} / {gift}',
    'gift.caption': 'Your bonus lasts for this run.',
    'gift.sponsor.fan_club': 'THE FAN CLUB',
    'gift.sponsor.titan_motors': 'TITAN MOTORS',
    'gift.sponsor.octane_tv': 'OCTANE TV',
    'gift.sponsor.midnight_club': 'MIDNIGHT CLUB',
    'gift.fans.title': 'A GIFT FROM THE FANS',
    'gift.fans.caption': 'Pick one. Then walk through the cash-out door.',
    'gift.fans.lounge_caption': 'Pick one. Then walk through the cash-out door, or visit the secret lounge.',
    'gift.fans.sub': 'YOUR RUN ENDS ONLY AT THE CASH-OUT DOOR',
    'gift.reroll': 'RE-ROLL!',
    'gift.reroll_left': {one: 'New gifts! {count} re-roll left this run.', other: 'New gifts! {count} re-rolls left ' +
      'this run.'},
  },
  notes: {
    'gift.detail': 'A gift\'s bonus and the stat it raises, e.g. "+30% DAMAGE".',
    'gift.tier_label': 'Banner when a gift is taken: {tier} is 1 to 5, {detail} what it gives.',
    'gift.taken_by': 'A notice in co-op: {player} is the contestant\'s typed name.',
    'gift.sponsor.titan_motors': 'An invented sponsor of the show (a car maker); translate or keep as a brand.',
    'gift.reroll_left': 'RRRR, the Room Reward Re-Roll, lets the contestant swap their gifts for new ones.',
  },
  max: {
    'boost.damage.name': 12, 'boost.rate.name': 12, 'boost.ammo.name': 12, 'boost.speed.name': 12,
    'boost.prize.name': 12, 'boost.specialization.name': 12, 'boost.luck.name': 12, 'boost.magnet.name': 12,
  },
} as const;
