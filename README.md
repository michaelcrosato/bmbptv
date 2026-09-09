# Big Money Big Prizes TV

A standalone arcade twin-stick shooter. `bmbptv.html` is the source of truth and contains the game code, styles, canvas graphics, and synthesized audio. Edit that file to change the game.

## Local development

Use Node.js 24 and npm:

```sh
npm ci
npm run dev
```

Open <http://127.0.0.1:3000>. Refresh after editing the source. To use another port, set the `PORT` environment variable.

There are no npm dependencies: the development server and build use Node.js built-ins. The browser loads the **Press Start 2P** font from Google Fonts, with a monospace fallback. No environment variables or API keys are required.

## Build and preview

```sh
npm run build
npm run preview
```

The build copies `bmbptv.html` without changing its contents to `dist/index.html` and `dist/bmbptv.html`. Both `/` and `/bmbptv.html` serve the game. Generated files are ignored by Git; edit the original HTML, then rebuild.

## Controls

- Move: WASD or arrow keys
- Fire: IJKL or mouse
- Smart bomb: Space
- Dodge roll: Shift
- Gamepad support is built into the game
- Footer buttons toggle CRT effects and audio, or restart the game

## GitHub and Vercel

Private repository: <https://github.com/michaelcrosato/bmbptv>

Live game: <https://bmbptv.vercel.app>

Vercel project: <https://vercel.com/michaelcrosato-1122s-projects/bmbptv>

Vercel is connected to the GitHub repository with `main` as the production branch. Pushing to `main` deploys the game automatically. It uses the settings in `vercel.json`: the **Other** framework preset, `npm ci` to install, `npm run build` to build, and `dist` as the output directory.

Only the generated game files are deployed. Local dependencies, `.vercel` settings, and environment files are ignored by Git.
