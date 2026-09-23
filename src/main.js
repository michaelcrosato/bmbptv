// Composition root. Modules only declare things; boot() then runs the ordered start-up list (src/game/990-boot.js).
import { boot } from './game/990-boot.js';

boot();
// The test hook exists only under automation (or with ?test=1); normal play never downloads it.
if (navigator.webdriver || /[?&]test=1\b/.test(location.search)) await import('./testing/hook.js');
