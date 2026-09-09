# Big Money Big Prizes TV

A standalone arcade twin-stick shooter: **The Broadcast Circuit**. `bmbptv.html` is the source of truth and contains the game code, styles, canvas graphics, music, announcer recordings, and sound effects. Edit that file to change the game.

## Local development

Use Node.js 24 and npm:

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. Refresh after editing the source. To use another port, set the `PORT` environment variable.

There are no npm dependencies: the development server and build use Node.js built-ins. All game assets are embedded in the HTML. Solo play works offline when opening the HTML directly; scores and settings save in the browser. No environment variables or API keys are required to build or play solo.

Online co-op supports up to four players using native browser WebRTC and the default PeerJS signaling service. It needs an internet connection and may need a TURN relay on restrictive networks. Optional custom signaling and relay settings are available in the co-op menu; no private signaling or TURN server is included in this repository.

## Build and preview

```sh
npm run build
npm run preview
```

The build copies `bmbptv.html` without changing its contents to `dist/index.html` and `dist/bmbptv.html`. Both `/` and `/bmbptv.html` serve the game. Generated files are ignored by Git; edit the original HTML, then rebuild.

## Controls

- Move: WASD or the left gamepad stick
- Aim and fire: arrow keys, IJKL, the right gamepad stick, or aim with the mouse and hold left click
- Screen wipe: Space or Shift
- Pause and settings: Escape or P
- Circuit map: Q
- Leave a vehicle: E
- Mute: M
- Touch: drag on the left to move and auto-fire; drag on the right to aim and fire

The pause menu includes sound, display, and restart controls. Open **How to Play** for the complete rules and gamepad controls.

## GitHub and Vercel

Private repository: <https://github.com/michaelcrosato/bmbptv>

Live game: <https://bmbptv.vercel.app>

Vercel project: <https://vercel.com/michaelcrosato-1122s-projects/bmbptv>

Vercel is connected to the GitHub repository with `main` as the production branch. Pushing to `main` deploys the game automatically. It uses the settings in `vercel.json`: the **Other** framework preset, `npm ci` to install, `npm run build` to build, and `dist` as the output directory.

Only the generated game files are deployed. Local dependencies, `.vercel` settings, and environment files are ignored by Git.
