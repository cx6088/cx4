# Voxel Dominion V2

A browser-based 3D voxel starter game with:

- Optimized instanced voxel terrain for better FPS
- Mouse-relative WASD movement
- Singleplayer random parkour mode
- Multiplayer PvP with selectable kits
- Multiplayer battle royale with 10-minute peaceful gathering/crafting phase
- Inventory/hotbar
- Weapons, heals, buffs, blocks, materials and crafting
- WebSocket multiplayer server

## Run locally

```bash
npm install
npm start
```

Open `http://localhost:3000`.

## Render settings

If the files are at the repository root:

- Build Command: `npm install`
- Start Command: `npm start`

No environment variables are required.

If you accidentally uploaded the folder inside another folder, set Render's Root Directory to the folder that contains `package.json`.

## Controls

- WASD: move
- Mouse: look
- Space: jump
- Shift: sprint
- 1-9: select inventory slot
- Left click: use weapon/item or break block when holding blocks
- Right click: place block when holding block item
- C: crafting panel
- R: respawn after death


Hotfix: Play button starts game first; click canvas to lock mouse separately.
