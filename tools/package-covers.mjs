// The package's three screenshots (AI Hub Catalogue v1, *The screenshots*): 640 x 480 baseline JPEGs at quality 58 of
// a 960 x 720 window, outside a session, in English: 0.jpg the title, 1.jpg a busy Money Pit, 2.jpg a themed room.
// The window is shot at full size and shrunk smoothly: at the catalogue's device scale of 2/3 the browser draws the
// pixel art at two thirds and drops whole rows of the pixel font. Every frame is looked at before it is handed in.
import {mkdirSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const VIEW = {width: 960, height: 720};
const SHOT = {width: 640, height: 480, quality: 58};
const THEMED = 'paint';   // the third cover's room: a themed room, unlike the Money Pit of the second

// Into the show as a player gets there: Start Show, the Veteran, then on through the cards.
async function startShow(page) {
  await page.click('#startBtn');
  await page.waitForTimeout(600);
  await page.getByRole('button', {name: /veteran/i}).first().click();
  for (let i = 0; i < 5; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(500); }
}

// Plays for `seconds`: circling and firing round the arena, so the frame shows the game being played.
async function play(page, seconds) {
  const move = ['KeyW', 'KeyD', 'KeyS', 'KeyA'], aim = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'];
  for (let t = 0; t < seconds; t++) {
    await page.keyboard.down(move[t % 4]); await page.keyboard.down(aim[t % 4]);
    await page.waitForTimeout(1000);
    await page.keyboard.up(move[t % 4]); await page.keyboard.up(aim[t % 4]);
  }
}

// A themed room from its guide: Featured maps, the room's card, then its practice.
async function startThemed(page, room) {
  await page.click('#titleFeatured');
  await page.waitForTimeout(500);
  await page.click(`#featured-${room}`);
  await page.waitForTimeout(500);
  await page.click('#guideStart');
  await page.waitForTimeout(800);
  for (let i = 0; i < 2; i++) { await page.keyboard.press('Enter'); await page.waitForTimeout(500); }
}

// The window at full size, shrunk to 640 x 480 with smoothing, as a baseline JPEG at quality 58.
async function shoot(page, shrink, path) {
  const png = (await page.screenshot({type: 'png'})).toString('base64');
  const jpeg = await shrink.evaluate(async ([b64, w, h, q]) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, w, h);
    return c.toDataURL('image/jpeg', q).split(',')[1];
  }, [png, SHOT.width, SHOT.height, SHOT.quality / 100]);
  writeFileSync(path, Buffer.from(jpeg, 'base64'));
}

export async function takeCovers(pageFile, dir) {
  const {chromium} = createRequire(import.meta.url)('playwright');
  mkdirSync(dir, {recursive: true});
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({viewport: VIEW}), page = await context.newPage();
    const shrink = await context.newPage();   // a blank page that shrinks the frames, apart from the game
    const open = async () => {
      await page.goto(pathToFileURL(pageFile).href + '?lang=en', {waitUntil: 'load'});
      await page.waitForTimeout(2500);
    };
    await open();
    await shoot(page, shrink, join(dir, '0.jpg'));
    await startShow(page);
    await play(page, 12);
    await shoot(page, shrink, join(dir, '1.jpg'));
    await open();
    await startThemed(page, THEMED);
    await play(page, 8);
    await shoot(page, shrink, join(dir, '2.jpg'));
    console.log(`covers: ${dir}/0.jpg 1.jpg 2.jpg (look at each before handing them in)`);
  } finally {
    await browser.close();
  }
}
