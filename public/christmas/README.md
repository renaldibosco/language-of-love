# The Snowman ⛄ — a Christmas card made of code

A 3D Christmas night, written by hand in Three.js, living next to the Language of Love rose.

- **He builds himself.** Three snowballs roll in across the snow, growing as they go, and stack up with a soft thump. Coal eyes, a carrot nose and a coal smile pop on, then the buttons, the twig arms, a knitted scarf, and a Santa hat that drops from the sky and bounces.
- **The tree lights up** bottom to top, the gold star ignites, and "Merry Christmas" appears.
- **Santa crosses the moon** with nine reindeer, Rudolph's nose glowing, a trail of gold sparkle behind and sleigh bells passing from left to right. Every 30 seconds.
- **"Merry Christmas" falls in 46 languages**, each in its own script (Tamil, Odia, Hindi, Malayalam, Arabic, Japanese, Amharic…). Tap a falling greeting to see the language and how to say it.
- **Tap the snowman** and he waves and tips his hat. **Tap the tree** (or ✨) to change the lights.
- **A music box** plays "Jingle Bells" and "We Wish You a Merry Christmas" (both public domain), with sleigh bells, made live with the Web Audio API. No audio files.
- Northern lights, a log cabin with its lamps on and wood smoke from the chimney, snow that sparkles as you move, and snow falling all night.

## Send it to someone

Add their name to the link:

```
…/christmas/?to=Echo&from=Reno
```

The card then says **Merry Christmas, Echo** with **with love, Reno** underneath.

## Run it

It is plain HTML and JavaScript, so any static server works:

```bash
cd public/christmas
python3 -m http.server 8000
```

Then open http://localhost:8000. When the site is built with `npm run build`, Vite copies this folder to `dist/christmas/`, so on GitHub Pages it lives at `/language-of-love/christmas/`.

### Testing links

- `?t=12` starts at second 12, `&pause=1` freezes the clock there.
- `window.__xmas` lets a test seek to any moment and draw just that frame.

## Files

| File | What it does |
|---|---|
| `main.js` | Renderer, lights, the camera's short film, taps, the clock |
| `scene/snowman.js` | The snowman and his build animation |
| `scene/tree.js` | The Christmas tree, its lights, star and presents |
| `scene/santa.js` | Santa's sleigh and reindeer, flight path, sparkle trail |
| `scene/world.js` | Sky, moon, stars, northern lights, ground, forest, cabin, smoke, snowfall |
| `scene/flakes.js` | The falling greetings |
| `scene/greetings.js` | "Merry Christmas" in 46 languages, with pronunciation |
| `audio.js` | The music box, sleigh bells and little sound effects |
| `fonts/` | Noto and Cormorant Garamond, cut down to only the letters used (87 KB for every script) |
| `lib/` | Three.js r174 and OrbitControls (MIT), and a public-domain simplex noise |

Fonts are under the SIL Open Font License 1.1 (`fonts/OFL.txt`).
