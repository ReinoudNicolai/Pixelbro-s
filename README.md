# Voxel Quest
Original voxel auto-battler (Three.js, no build step). Static files: index.html, style.css, game.js.

## Deploy to Cloudflare Pages
Option A (GitHub): push this folder to a repo -> Cloudflare dashboard > Workers & Pages > Create > Pages > Connect to Git.
Framework preset: None. Build command: (empty). Output directory: /

Option B (direct upload): `npx wrangler pages deploy . --project-name voxel-quest`
