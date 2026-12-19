# I Have A Question 👉👈

A funny little website, powered by React, Typescript, and loneliness.

Features cute cats. Should not have taken 4 hours to make 💀.

## Development

Use Node.js 24 LTS (or Node.js 22.13+ on the 22.x line).

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Assets and the app are served under `/projects/ihaveaquestion/`;
change `base` in `vite.config.ts` if deploying elsewhere.

```sh
npm run lint
npm run build
npx playwright install chromium webkit
npm test
npm audit
```

The browser tests build and serve the production app. They cover desktop Chrome,
Android-sized Chrome, and iPhone-sized WebKit, including delayed images, repeated No
escapes, resizing, rotation, zoom, and keyboard interaction. WebKit's zoom test is
skipped because page scale emulation uses the Chromium DevTools protocol.

TypeScript stays on 6.0 because it is within
[typescript-eslint's supported range](https://typescript-eslint.io/users/dependency-versions/).

## Version 1.1.0

- Updated React, Vite, and lint tooling; refreshed the lockfile to remove known dependency vulnerabilities.
- Reserved layout space and remounted screens to avoid stale images and jumping controls.
- Fixed No's viewport bounds while retaining the original hover, mobile click, sound, and CSS transition behavior.
- Improved responsive sizing, keyboard focus, and reduced-motion support.

### I dare you to click "No."

![img.png](images/img1.png)
![img.png](images/img2.png)

## Why Does This Exist?

Nicole made me do it 😒
([Original Video Inspiration](https://www.instagram.com/reel/DF1jPvJh7Ju/?utm_source=ig_web_copy_link&igsh=MzRlODBiNWFlZA==))

![2025-02-14 Nicole Made Me Do It.png](images/2025-02-14%20Nicole%20Made%20Me%20Do%20It.png)

