// Line-art icons for the themed rooms (48x48, stroked, no fill), from the legacy menus. Each part is [tag, attributes].
// Rooms without an entry, and every secret room, use the arrow.

export const ROOM_ICONS: Readonly<Record<string, readonly (readonly [string, Readonly<Record<string, string>>])[]>> = {
  arrow: [['path', {d: 'M8 24h30M28 14l10 10-10 10'}]],
  powder: [['circle', {cx: '23', cy: '29', r: '14'}], ['path', {d: 'M23 15V9h8l3-6M32 7l7 1M33 7l2-6M23 22v14M16 29h14'}]],
  haunted: [
    ['path', {d: 'M9 42V20a15 15 0 0 1 30 0v22l-8-5-7 5-7-5-8 5z'}], ['circle', {cx: '18', cy: '21', r: '2'}],
    ['circle', {cx: '30', cy: '21', r: '2'}], ['path', {d: 'M19 30h10'}],
  ],
  paint: [['path', {d: 'M9 7h30v13H9zM39 13h5v16H24v14M14 7V3M21 7V3M28 7V3M35 7V3'}]],
  drift: [['path', {d: 'M8 36L34 5l9 20-31 16-4-5zM22 21l9 8M8 28L2 40M16 42l-7 4'}], ['circle', {cx: '31', cy: '19', r: '4'}]],
  train: [
    ['path', {d: 'M7 36h34V17H7zM12 17V5h22v12M12 10h22M5 40h38M16 36v7M32 36v7'}],
    ['circle', {cx: '16', cy: '27', r: '3'}], ['circle', {cx: '32', cy: '27', r: '3'}],
  ],
  ringfall: [
    ['ellipse', {cx: '24', cy: '24', rx: '18', ry: '9', transform: 'rotate(-35 24 24)'}],
    ['ellipse', {cx: '24', cy: '24', rx: '12', ry: '4', transform: 'rotate(-35 24 24)'}],
    ['path', {d: 'M24 8v6M24 34v6M8 24h6M34 24h6'}],
  ],
  gauntlet: [['path', {d: 'M8 41V11h8v7h5V7h6v11h5v-7h8v30H8zM19 41V29a5 5 0 0 1 10 0v12M14 25v4M34 25v4'}]],
  tilt: [
    ['path', {d: 'M13 4h22l7 37H6L13 4zM13 33l8 4M35 33l-8 4'}], ['circle', {cx: '26', cy: '19', r: '5'}],
    ['path', {d: 'M16 11l2 1M34 25l-3 1'}],
  ],
  robotron: [
    ['path', {d: 'M12 13h24v21H12zM17 6v7M31 6v7M6 19h6M36 19h6M18 34v8M30 34v8M19 29h10'}],
    ['path', {d: 'M18 20h3M27 20h3', 'stroke-width': '4'}],
  ],
  geometry: [['path', {d: 'M24 3l19 21-19 21L5 24 24 3zM24 14l9 10-9 10-9-10 9-10zM5 5h4M39 43h4'}]],
};

// The featured-maps order (the legacy grid); rooms not listed follow in id order.
export const FEATURED_ORDER: readonly string[] = ['powder', 'haunted', 'paint', 'drift', 'train', 'ringfall', 'gauntlet',
  'tilt', 'robotron', 'geometry'];
