# Centipede Apocalypse

A kid-friendly **Space Blaster** arcade game built for **iPad touch play** and desktop browsers. Blast Starpedes across **9 unique vertical and horizontal worlds**, weave around solid biome obstacles, flip 180° to shoot backwards, defeat giant Bosses, and solve adaptive math challenges to unlock upgrades and rescue missions.

## Touch & Desktop Controls

- **Steer (Move Without Shooting)**: Drag with **1 finger** anywhere in your zone to fly stealthily around obstacles without firing.
- **Fire Blasters**: Add a **2nd finger** anywhere in your zone to shoot while your 1st finger steers; lift the 2nd finger to stop shooting.
- **Flip 180° (Shoot Backwards)**: **Double-tap** anywhere in your zone (or tap the **⇄** HUD button) to spin your spacecraft around and blast enemies behind you.
- **Desktop Keyboard**: Move with **Arrow Keys / WASD**, hold **Space** to shoot, and press **Shift** or **F** to flip (Player 2 in Same-iPad Co-op uses **IJKL**, **Enter**, and **/**).

## Game Modes

- **Solo Mission**: Full-screen multi-touch flight across 9 unique alternating Vertical and Horizontal worlds plus Boss battles.
- **Same-iPad Co-op (2 Players)**: Two kids play side-by-side on one iPad! Zones split **Left / Right** on Vertical levels and **Top / Bottom** on Horizontal levels.
- **Online Co-op (Room Codes)**: Play together across two separate iPads using a 4-character room code (requires a live Node.js WebSocket server).

## Adaptive Math Mechanics

- **Between-Level Prize Gate**: Clearing a level opens a math gate—solve on the 1st try for a blaster/shield prize, solve on the 2nd try to advance, or read a step-by-step explanation if you miss twice.
- **Math Shield Rescue & Boss Second Chance**: Losing all lives pauses the action for a rescue challenge that restores lives and energy shields.
- **Floating Math Bonus Capsules**: Glowing bonus equations drift across the screen during battle—fly into one whenever you want an optional power-up challenge.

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
