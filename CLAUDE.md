# Mt Olive Signature Residences — site rules (condensed from the build handoff, kept locally in docs/HANDOFF.md, not committed)

Leasing website for a 31-unit rental building at 1001 17th St NE, Washington, DC 20002 (Trinidad, to confirm). Domain mtoliveresidences.com.
Brand: logo kit SVGs in public/brand (never retype the logo), Playfair Display 600 headlines, Montserrat 500 body, charcoal #33302B / cream #F4E5D4 / orange #DD6312.
Stack: Astro 5 static, Tailwind v4 (tokens in `src/styles/global.css`), Preact islands only for the unit finder
and building index, CSS-first motion, Netlify Forms + one Netlify Function (`netlify/functions/lead-notify.mts`).

## Non-negotiables
- No preloader, no scroll-jacking, no autoplay video, no custom cursor, no 3D.
- Primary buttons: ink text on orange. Never white text on orange (3.06:1 fails).
- Orange text on light backgrounds uses `--orange-deep`; on brick uses `--orange-glow`.
- Every animation runs once, uses transform/opacity/clip-path only, respects `prefers-reduced-motion`.
- Nothing animates before the LCP image is painted.
- Fair Housing: copy describes the building, units and location, never who should live there.
  Equal Housing Opportunity logo and statement in every footer. Never ask protected-trait questions on forms.
- All facts come from `src/content/*.json`. Do not invent amenities, prices, distances or claims.
  Placeholders stay visible as `[PLACEHOLDER]` / `[X]` in data files until replaced.
- Addresses always carry the quadrant: `1001 17th St NE, Washington, DC 20002`.
- Renderings and virtually staged photos carry a visible caption.

## Floor plans (private source, public output)
The architect's PDFs (ADG+G, A100-A104) live OUTSIDE the repo in C:/Users/milli/Downloads/a102typicalfloorplan and must never be
committed or published. `sh scripts/plans-build.sh` extracts bare-bones plans (walls, fixtures, door swings, room names; no
dimensions, tags or title block) into `public/plans/{S1,S2,A1-A4,B1,B2,P1-P3}.svg` plus `-thumb.png` rasters for cards.
Unit-to-layout boxes are in that script; `scripts/plans-extract.py` does the filtering. Cards use the PNG thumbs, the
zoomable viewer uses the SVG.

## Data
- `src/content/units.json` — 31 units from the drawing schedule: 2 studios, 16 one-bed, 10 two-bed, 2 one-bed penthouses, 1 two-bed penthouse; floors 0 (garden) to 5 (penthouse); planId = layout code. Source of truth.
- `src/content/unit-types.json` — 5 types with their layouts (plans), copy, features, photo assignment.
- `src/content/site.json` — address, contact, hours, legal statements, amenities.
- `src/content/places.json` — neighborhood places.

## Quality gates (launch)
Lighthouse mobile: Performance 90+ (target 95), A11y/BP/SEO 95+ (target 100). LCP < 2.5s, CLS < 0.1, INP < 200ms.
Home JS < 70 KB gz, fonts 2 files < 160 KB, hero AVIF 1600w < 250 KB. axe: 0 violations.
`npm run build && npm run audit:axe && npm run audit:lh`.

## Deploy
Netlify, build `npm run build`, publish `dist`. Env vars: RESEND_API_KEY, LEAD_NOTIFY_TO, LEAD_NOTIFY_FROM, PUBLIC_CAL_LINK, PUBLIC_PLAUSIBLE_DOMAIN, SITE_URL.
