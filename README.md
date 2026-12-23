# GeoPulse 3D

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://dash.cloudflare.com/?to=/:account/workers-and-pages/create/deploy-to-workers&repository=https://github.com/vendova/forgeopulse/tree/main)

A site for the geography channel [@geopulse.3d](https://www.instagram.com/geopulse.3d/): an interactive globe, a row of generative "plates", and the copy that explains them.

The whole thing is static. No framework, no build step, no dependencies at runtime.

## Run it

```bash
python3 -m http.server 12000
```

Then open <http://localhost:12000>.

## What is here

```
index.html              markup for all six sections
assets/css/style.css    design tokens, layout, components
assets/js/content.js    all copy and plate data: edit this first
assets/js/globe.js      dot-matrix globe, drag/pin interaction
assets/js/plates.js     the generative plate engine (5 renderers)
assets/js/main.js       rendering, scroll spy, modal, routing, clock
assets/data/land.js     land dots, int16 lon/lat pairs, base64
assets/data/coast.js    coastline rings for the plate maps
assets/fonts/           self-hosted Instrument Serif / Sans, IBM Plex Mono
assets/img/og.jpg       1200x630 social card
vercel.json             caching and security headers
```

### Editing content

Everything visible is in `assets/js/content.js`: the nine plates (title, place, coordinates, series, caption), the four series, the three process steps, the ticker and the spec table. Add a plate by appending an object with a unique `id`; the grid, the modal, the globe pins and the series counts follow automatically.

### The plate engine

Each plate is drawn on a canvas at 2x the CSS size. Five renderers are available through `kind`:

| `kind` | What it draws |
| --- | --- |
| `coast` | quarter-degree map with land dot-fill, coastlines, graticule, scale bar |
| `contour` | marching-squares elevation contours from value noise |
| `blocks` | isometric city, one extruded cell per footprint |
| `strata` | ice or rock section as horizontal bands |
| `ridge` | layered ridge silhouettes under a raking light |

Plates render lazily when they scroll into view, then re-render on resize. All of them are deterministic: the same `id` and index always produce the same image.

## Accessibility

- Skip link, visible focus rings, `scroll-margin-top` on every anchor.
- The globe is a focusable control: arrow keys rotate, `Home` resets, `Enter` opens the plate nearest the centre. Every plate is also a button in the Plates grid, so nothing is gesture-only.
- The globe spin, the ticker, the pulse loops and the plate scanlines all stop from one control (`Pause motion`) and start paused when the system asks for reduced motion.
- Body copy meets AA on both the bone and ink themes.

## Deploy in one click

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://dash.cloudflare.com/?to=/:account/workers-and-pages/create/deploy-to-workers&repository=https://github.com/vendova/forgeopulse/tree/main)

The button clones this repository into your Cloudflare account, runs `wrangler deploy` and gives you a `*.workers.dev` URL. Nothing to configure: the site is static, so the Worker serves files and runs no code.

### What makes it work

| File | Job |
| --- | --- |
| `wrangler.jsonc` | declares a Worker with static assets served from the repo root |
| `.assetsignore` | keeps the repository furniture (git, skills, configs) out of the upload |
| `_headers` | immutable caching for `/assets/*`, revalidate for HTML, plus `nosniff`, `SAMEORIGIN` and a `Permissions-Policy` |
| `package.json` | `wrangler` as the only dependency, with `dev` and `deploy` scripts |

### From your own terminal

```bash
npm install
npx wrangler login
npm run deploy          # https://geopulse-3d.<subdomain>.workers.dev
npm run dev             # local preview on :8787
```

### Vercel instead

The same repository deploys to Vercel with no build command:

```bash
vercel deploy --prod
```

`vercel.json` sets the equivalent caching and security headers there.

## Credits

- Land geometry: [Natural Earth](https://www.naturalearthdata.com/) 1:110m, via [world-atlas](https://github.com/topojson/world-atlas).
- Type: [Instrument Serif](https://fonts.google.com/specimen/Instrument+Serif), Instrument Sans and IBM Plex Mono, all under the SIL Open Font License.
- Built with the [Vercel Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) and the skills in `.agents/skills/`.

All plate captions, coordinates and series names are placeholder editorial. Replace them with the channel's own copy before publishing.
