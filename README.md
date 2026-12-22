# Signal District

Grounded WebAR + open-world neighbourhood street-battle game for the Pi Next hackathon.

Season 1, Dead Frequency: BLACKWIRE cut the city relays. You play RELAY / District 07. Quick AR Match uses the real device camera. If the camera cannot open, the match pauses and offers Retry Camera or a labelled Camera-Off Practice Preview. Play with Friends starts a squad match. Story chapters and all 8 weapons are free.

## Play

```bash
npm install
npm run dev
```

```bash
npm run build
npm run preview
```

## Modes

- **Regular Mode** — 3D street match with cover, squads, and Relay Nodes
- **Play with Friends** — squad room, shared start, live positions in the same match
- **Start Live Camera AR** — real rear camera + gyro aim. No stand-in street photo if the camera is missing
- **Open-World Map** — Leaflet + CARTO/OSM tiles, live GPS or Scout Mode (Soho fallback), engage in Regular Mode or Live Camera AR

## Controls

- Desktop: WASD move, mouse look, click fire, right mouse ADS, R reload, G smoke, Q Recon, F EMP, E interact
- Mobile / Pi Browser: virtual stick, drag look, Fire / ADS / Reload / Smoke / EMP

## Blender assets

Polished v3.3 weapons, props, and Grab3D portraits live in `public/assets/v32/`. Weapon GLBs lazy-load on Gunsmith or equip. See `CREDITS.md` for CC-BY 3.0 attributions.

## Pi Network

Production Mainnet app metadata lives in `.pi-onboard.json` (`app_id`, `slug`, `host_network`). That file is non-secret.

- SDK: `https://sdk.minepi.com/pi-sdk.js`
- `Pi.init({ version: "2.0", sandbox: false })` for this Mainnet app
- Auth scopes: `username`, `payments`
- Demo / Guest Mode outside Pi Browser, with no secrets required
- U2A cosmetics only: Rescue Orange, Titanium Field, Storm Slate, callsign badge, Field Founder Pass
- Embed headers: no `X-Frame-Options`; CSP `frame-ancestors 'self' https://*.pinet.com https://*.minepi.com`; `connect-src` includes `'self'`, `blob:`, and `https://socialchain.app`
- Domain verification: after Pi Developers returns a key, place the exact plain-text value in `public/validation-key.txt` so the deployed app serves `/validation-key.txt`. Do not commit a real key. See `public/validation-key.txt.example`.
- Payments backend: `server/pi-payments.mjs` and `server/app-server.mjs` read **server-only** `PI_NETWORK_API_KEY`. Live U2A also requires the app wallet to be configured in the Pi Developer Console first. An API key alone is not enough. Until live keys, a public HTTPS deployment, and wallet setup are complete, Demo / Guest checkout stays on.
- Listing icon: `public/icon-1024.png` and `public/icon-1024.svg` (1024×1024, no Pi trademark)

This repository does not contain API keys, wallet seeds, or a validation key.

## Privacy

`/privacy` states that camera video and GPS stay on-device and are never uploaded.
