# Starpede Math Blaster

A kid-friendly **Space Blaster** arcade game inspired by *Centipede Chaos*, built for **iPad touch play** and desktop browsers. Blast winding Starpedes, shatter space-crystal asteroids, defeat Mothership Bosses, and solve adaptive math challenges to restore lives, recharge shields, and unlock blaster upgrades.

## Game Modes

- **Solo Mission**: Drag anywhere in the lower flight zone to steer your starfighter with automatic plasma fire.
- **Same-iPad Co-op (2 Players)**: Two kids can play side-by-side on one iPad! Multi-touch splits control into Left Zone (Player 1, Cyan) and Right Zone (Player 2, Amber).
- **Online Co-op (Room Codes)**: Play together across two separate iPads using a 4-character room code (requires a live Node.js WebSocket server).

## Adaptive Math Mechanics

- **Math Shield Rescue & Boss Second Chance**: Losing all lives pauses the action for a calm, high-contrast math challenge with 4 big tap-friendly answer choices (so the iPad keyboard never pops up). Solving correctly restores lives and grants temporary energy shields—even mid-boss fight.
- **Between-Wave Super Vault**: Clearing a wave opens a quick bonus equation to unlock **Triple Blaster**, **Rapid Fire**, **Energy Shield**, or **+1 Life**.
- **Adaptive Tiers 1–4**: Starts with simple addition/subtraction and scales up automatically through multiplication and division as kids build streaks, offering gentle visual hints when needed.

## Hosting on GitHub Pages (Solo & Same-iPad 2P)

This repository includes an automatic GitHub Actions workflow (`.github/workflows/deploy-pages.yml`) that builds and publishes the game to GitHub Pages:

1. Push your changes to the `main` branch on GitHub.
2. In your GitHub repository, open **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Once the workflow finishes, open the published `github.io` URL on your iPad in Safari (you can also tap **Share → Add to Home Screen** for full-screen arcade play).

> **Note on Online Room Codes**: GitHub Pages only hosts static files, so Solo and Same-iPad Co-op work directly on GitHub Pages. To enable cross-iPad Online Room Codes, deploy this repository to a Node.js host (such as Render, Railway, or Cloud Run) with `npm install && npm run build` and `npm start`, or paste your WebSocket server URL (`wss://your-server.example.com/ws`) into the Online Co-op screen.

## Local Development

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. For production:

```bash
npm run build
npm start
```
