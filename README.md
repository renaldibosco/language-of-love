# Language of Love 🌹

> *Love has no language, yet every language knows how to express it.*

A realistic 3D rose made entirely of **22,186 "I love you"s** in **117 languages**, each written in its own script. Built with React, TypeScript, Three.js and custom GLSL shaders.

**[▶ Open the live rose](https://renaldibosco.github.io/language-of-love/)**

**Tap any word on the rose** to see:

- the **language** it is written in
- the phrase in its **own script**
- **how to say it**, written for English speakers
- what it means: **I love you**

Every word in that language then glows across the rose. Use **‹ prev / next ›** to browse all 117.

<p align="center">
  <img src="docs/screenshots/rose.jpg" alt="The finished rose with the quote" width="32%" />
  <img src="docs/screenshots/tap-tamil.jpg" alt="Tapping a word shows Tamil, the phrase, and how to say it" width="32%" />
  <img src="docs/screenshots/bloom.jpg" alt="The rose opening, seen from above" width="32%" />
</p>

---

## What happens (25 seconds)

| Time | Stage | What you see |
|---|---|---|
| 0 – 3 s | **bud** | Sentences in every language stream in from space and wrap into a closed rosebud |
| 3 – 5.5 s | **stem** | Stem, leaves and the green sepals grow in |
| 5.5 – 23.5 s | **bloom** | 52 petals open one by one, outside to inside, while the camera flies over and through the rose |
| 23.5 s → | **quote** | The camera settles on the full rose, then you can drag, zoom and tap words |

## How the rose looks real

- **Curved petals, not flat boards.** Each petal's side profile is built by bending it along its length. It leaves the base curving outward (the round bowl), rises straight (the cup wall), then its rim **rolls back**. The corners roll further, which gives the pointed lip real rose petals have.
- **52 petals on the golden angle (137.5°)**, the same spiral real roses grow in. Inner petals stay wrapped tight around the heart; outer petals open wider.
- **Light from the side.** Words are lit by a key light, with soft wrap-around shading and light that shines *through* thin petals when seen from behind.
- **Shadow at the bottom of the cup** and a dark-base-to-bright-rim gradient on every petal, so overlapping petals stand apart.
- **A slightly different tone for each petal**, like a real flower.
- **Bright word outlines** trace every petal edge.

## Run it on your computer

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/renaldibosco/language-of-love.git
cd language-of-love
npm install
npm run dev
```

Open the address it prints (usually http://localhost:5173).

### Handy links while testing

- `?t=12`: start at second 12
- `?t=25&pause=1`: jump straight to the finished rose and stay there

### One file to share

```bash
npm run build:single
```

This makes `dist/index.html`, a single file with everything inside. Send it to anyone and they double-click it to open. Fonts load from Google Fonts, so it needs internet for the non-Latin scripts to look their best.

## Project files

| File | What it does |
|---|---|
| `src/data/languages.ts` | The 117 languages: phrase, font, right-to-left flag and **pronunciation** |
| `src/graphics/roseGeometry.ts` | The shape of every petal, sepal, the stem and leaves (bud and bloom positions for all 22,186 words) |
| `src/graphics/roseShaders.ts` | GLSL that moves, lights and highlights every word on the GPU |
| `src/graphics/textAtlas.ts` | Draws all 117 phrases into one texture |
| `src/graphics/timeline.ts` | The 25-second timing and camera path |
| `src/components/RoseCanvas.tsx` | Three.js scene, tap and hover detection |
| `src/components/HudOverlay.tsx` | Counters, timeline, quote and the language card |

## Deploying

Every push to `main` builds the site and publishes it to GitHub Pages (`.github/workflows/deploy.yml`).

## Credits

- **Original rose engine:** [Rishi Sharma](https://github.com/Rishisharma029/language-of-love) (MIT)
- **Realistic petal shape, lighting, phone camera, tap-to-translate, pronunciations:** Paul Renaldi ([@renaldibosco](https://github.com/renaldibosco))
- Inspired by the "Language of Love" reel by @arpita_techai

MIT License. See [LICENSE](LICENSE).
