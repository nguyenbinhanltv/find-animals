# Credits

Everything you see and hear in the game was made for it. No stock models, textures, recordings, samples or AI-generated media.

| What | Source |
|---|---|
| Ten animals, fox, farmer, camera, cart, three kits of farm things | Modelled, painted, rigged and animated by scripts in `blender/` (editable `.blend` next to each) |
| Ground, sky, water, hills, plants, effects | Code in `src/client/scene/` |
| Sounds and music | Synthesised in the browser, most of it at start-up, by `src/client/audio/`; the tune is written out in `score.ts` |
| Logo, icons, paper, prints | SVG, CSS and canvas in `src/client/ui/` and `src/client/scene/sign.ts` |
| Text | Written for the game in Vietnamese and English |

## Fonts (SIL Open Font License 1.1, bundled via Fontsource)

- **Grandstander**: © 2020 The Grandstander Project Authors, github.com/Etcetera-Type-Co/Grandstander
- **Be Vietnam Pro**: © 2021 The Be Vietnam Pro Project Authors, github.com/bettergui/BeVietnamPro
- **Patrick Hand**: © 2010-2012 Patrick Wagesreiter

## Software

three.js (MIT) and ws (MIT) ship with the game. Vite, TypeScript, esbuild, tsx, Vitest and Playwright are used to build and test it. Blender (GPL) produced the models; its licence does not extend to them.
