// The vehicles' words (AI Hub Languages v1): each vehicle's name (shared id vehicle.<type>.name; the helicopter is
// the HUEY), the labels floating over vehicles and drivers, and the messages when a vehicle is parked at a door.
export const VEHICLE_LINES = {
  lines: {
    'vehicle.jeep.name': 'JEEP',
    'vehicle.helicopter.name': 'HUEY',
    'vehicle.tank.name': 'TANK',
    'vehicle.keys_inside': 'KEYS INSIDE',
    'vehicle.armor': '{vehicle} / {hp} ARMOR',
    'vehicle.ejected': 'EJECTED / KEEP MOVING',
    'vehicle.parked': 'PARKED / WALK ON TO RIDE',
    'vehicle.warning': {one: '{vehicle} / {count} SECOND', other: '{vehicle} / {count} SECONDS'},
    'vehicle.owner': '{vehicle} / {player}',
    'vehicle.parked_outside.room': '{vehicle} PARKED OUTSIDE. It waits for the next room that allows it.',
    'vehicle.parked_outside.size': '{vehicle} PARKED OUTSIDE. Gigantaur and Tiny Tim cannot ride here; it waits for ' +
      'a room where you can.',
    'vehicle.waiting': 'Your {vehicle} is waiting by the door.',
  },
  notes: {
    'vehicle.keys_inside': 'Floats over a damaged enemy vehicle that can now be boarded.',
    'vehicle.owner': 'Floats over a vehicle kept for one contestant: {player} is their seat, such as P2.',
    'vehicle.parked_outside.size': 'Gigantaur and Tiny Tim are perks (names kept as written).',
  },
  max: {'vehicle.jeep.name': 8, 'vehicle.helicopter.name': 8, 'vehicle.tank.name': 8},
} as const;
