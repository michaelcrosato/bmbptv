// The package's three screenshots (AI Hub Catalogue v1, *The screenshots*): 640 x 480 JPEGs at quality 58, taken in a
// 960 x 720 window at a device scale of 2/3, outside a session, in English: 0.jpg the title, 1.jpg and 2.jpg two
// moments of play. Every frame is looked at before the package is handed in.
import {mkdirSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const VIEW = {width: 960, height: 720};
const SHOT = {type: 'jpeg', quality: 58};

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

export async function takeCovers(pageFile, dir) {
  const {chromium} = createRequire(import.meta.url)('playwright');
  mkdirSync(dir, {recursive: true});
  const browser = await chromium.launch();
  try {
    const page = await (await browser.newContext({viewport: VIEW, deviceScaleFactor: 2 / 3})).newPage();
    await page.goto(pathToFileURL(pageFile).href + '?lang=en', {waitUntil: 'load'});
    await page.waitForTimeout(2500);
    await page.screenshot({...SHOT, path: join(dir, '0.jpg')});
    await startShow(page);
    await play(page, 6);
    await page.screenshot({...SHOT, path: join(dir, '1.jpg')});
    await play(page, 9);
    await page.screenshot({...SHOT, path: join(dir, '2.jpg')});
    console.log(`covers: ${dir}/0.jpg 1.jpg 2.jpg (look at each before handing them in)`);
  } finally {
    await browser.close();
  }
}
