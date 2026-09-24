// Ordinary enemies: [hp, speed, radius, score value]. Plug-in rooms add their own types through the room contract.
export const ENEMY_SPECS = {
  grunt: [1, 67, 11, 100], runner: [1, 114, 9, 150], gunner: [3, 53, 12, 300], tank: [9, 37, 18, 700],
  mine: [2, 37, 10, 200], jeep: [7, 92, 18, 700], helicopter: [8, 104, 18, 850], zombie: [2, 44, 11, 170],
  zrunner: [2, 96, 10, 240], zbrute: [6, 34, 14, 500],
} as const;

export const ENEMY_NAMES = {
  grunt: 'Grunt', runner: 'Runner', gunner: 'Gunner', tank: 'Tank', mine: 'Mine', jeep: 'Jeep',
  helicopter: 'Helicopter', zombie: 'Zombie', zrunner: 'Zombie hunter', zbrute: 'Zombie brute',
} as const;

export const VEHICLE_ENEMIES = ['jeep', 'helicopter', 'tank'] as const;
