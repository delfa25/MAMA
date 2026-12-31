---
name: mama-minigame
description: >-
  Standard procedure to create or update a mini-game in mama-web following the
  project's diegetic minimal-HUD UX, portal navigation, T440s/WebXR performance
  rules, and Colyseus multiplayer/leaderboard integration.
---

# Creating or Updating an MAMA Mini-Game

Follow this checklist every time you add a new `MiniGameN` or modify an existing mini-game in `mama-web`.

## 1. Diegetic Minimal-HUD UX (No Action Prompts)

- **Do NOT add HUD buttons or modal cards** for:
  - Starting (`Commencer`, `Démarrer la partie`)
  - Replaying (`Rejouer`)
  - Returning to Hub (`Retour au Hub`)
- **Required interaction pattern:**
  - Arrive in `phase === 'ready'` (timer stopped, player free to look around and move).
  - Place an in-world glowing floor pad at `[0, 0.02, 2.2]` (`radius = 1.35`):
    - Visible whenever `phase !== 'playing'`.
    - Label reads `START` in `'ready'` and `REJOUER` in `'won' | 'lost'`.
    - Apply a `1200 ms` `padCooldownUntilRef` after finishing a round to prevent accidental instant restarts.
  - Listen for `Enter` and `Space` in the mini-game HUD to start/replay when `disableShortcuts` is `false` (disabled while `? Tutoriel` or `Classement` is open).
  - Keep the HUD strictly informational:
    - Compact top bar with game metrics, timer, and personal record.
    - When `won` or `lost`, show a single compact, buttonless result banner directly beneath the top bar.
  - Return to the Hub exclusively by walking through the in-world return `Portal` at `[0, 0, -6]`.
  - Document the mini-game's objective and start/replay method in the `? Tutoriel` modal (`src/components/UI/HUD.tsx`).

## 2. File Layout & Isolation

Create `src/games/MiniGameN/` with:
- `constants.ts` — phase union (`'ready' | 'playing' | 'won' | 'lost'`), HUD state interface, duration/radius/layout constants, return portal position, start pad position, `localStorage` best-score helpers, and `createInitial...HudState()`.
- `index.tsx` — 3D scene component using `useFrame` with **zero object allocations**, supporting both PC/mobile (`playerRef.current.position`) and WebXR (`state.camera.position`), plus audio hooks from `src/utils/sfx.ts`.
- `MiniGameNHUD.tsx` — minimal status bar, buttonless end banner, and `Enter`/`Space` shortcut hook.

## 3. Navigation, Continuity & Performance

- Extend `SceneId` in `src/components/UI/HUD.tsx` and `getArrivalSpawn` in `src/App.tsx`.
- Add a uniquely colored `Portal` in the Hub pointing to the new mini-game; spawn the player inside the room at `[0, 0, -3.2]` facing `+Z` (`yaw = 0`), with the return portal behind them at `[0, 0, -6]`.
- On exit back to the Hub, spawn the player facing away from that mini-game's Hub portal.
- Keep the shared background (`#0b0e14`), fog, lighting, `ACESFilmicToneMapping`, and `180 ms` CSS fade untouched.
- Never override the camera while `gl.xr.isPresenting` is true.

## 4. Colyseus Room & Leaderboard

- Extend `GameId` in `src/services/leaderboard.ts` and `server/src/rooms/MamaRoom.ts` (including score bounds validation).
- Register the new room in `server/src/index.ts` (`gameServer.define('minigameN', MamaRoom)`).
- Pass `onFinishRun` from `src/App.tsx` to update both localStorage and Colyseus (`submitScore`).
- Ensure the new column/row displays in `LeaderboardBoard.tsx` and the `Classement` modal in `HUD.tsx`.
- Keep full solo fallback when the Colyseus server is offline.

## 5. Verification

Run before finishing:
- `.\server\node_modules\.bin\tsc.cmd -p server/tsconfig.json`
- `.\node_modules\.bin\tsc.cmd -b`
- `.\node_modules\.bin\vite.cmd build`
- `.\node_modules\.bin\oxlint.cmd`
