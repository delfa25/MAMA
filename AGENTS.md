# MAMA — Project Guidelines

## Vision créative

MAMA est un univers virtuel social en 3D inspiré de l’ambition d’OASIS dans Ready Player One. Il développe son propre langage visuel, ses lieux et son histoire. Le monde 3D constitue l’interface principale. Le joueur doit pouvoir explorer, rencontrer d’autres personnes, participer à des activités et exprimer son identité.

Le Hub est la capitale virtuelle de MAMA. Les portails relient des lieux reconnaissables par leur architecture, leur couleur et leur ambiance. Les activités alimentent une économie commune en Delix. Le Sac rassemble les objets, l’équipement et les échanges. Préserver une expérience accessible sur navigateur, mobile et WebXR.

## Planètes

Le modèle de navigation est **univers → capitale → planète → région → activités**. Les portails du Hub donnent accès aux planètes. Une région est librement explorable et peut accueillir plusieurs activités facultatives. Les défis ne définissent pas la destination du portail.

- Le catalogue `src/worlds/planets.ts` définit les identifiants, noms, régions, couleurs et portes des planètes.
- Terre propose la grande vallée forestière à l’air libre hébergeant les vrais défis bien distants (**Collecte d’Orbes** à l’ouest, **Stand de Tir** à l’est) rémunérés en Delix (`MiniGame1` et `MiniGame2` avec `openAir` et `origin`).
- **Vesper (Zone de Guerre PvP)** : très vaste champ de bataille vallonné (`224×224 m`, relief continu `getVesperHeight`, bunkers, barricades, cratères, pylônes et feux). Combat temps réel via `1` Pistolet / `2` Arbalète / `3` Couteau (`pvp_attack` autoritaire côté serveur). Après **3 morts**, la victime retourne au Hub sans inventaire/équipement avec **50 DLX** (`resetAfterVesperWipe`), et **seuls ses Delix** tombent en pièces dorées (`droppedCoins`) ramassables par les autres (`pickup_coin` atomique).
- Nacre (archipel azur) est une grande région ouverte sans anciens semblants de jeux.
- `PlanetLandscape` et `EarthLandscape` produisent les décors procéduraux. Garder les limites, collisions et points d’intérêt cohérents.
- Chaque planète active possède une room Colyseus distincte. Ajouter les nouvelles rooms au serveur et documenter les activités dans le tutoriel.
- Les anciens mini-jeux restent dans le code pour une éventuelle réintégration comme activités de région. Le Hub ne les expose plus directement. La boutique reste un service du Hub.

## Feuille de route

1. **Hub et portails** — renforcer le centre de la place avec des motifs architecturaux au sol, conserver les salons sociaux et différencier les destinations par des aperçus procéduraux. Garder les trajectoires et portails traversables.
2. **Identité des destinations** — développer une direction artistique par salle, avec des formes, couleurs et sons cohérents. Documenter les nouvelles destinations dans le tutoriel.
3. **Avatars** — enrichir les silhouettes, accessoires et animations procédurales. Conserver la compatibilité avec les apparences équipées et les avatars distants.
4. **Progression** — prévoir des distinctions et titres liés aux activités et des récompenses persistantes. Réutiliser les résultats de jeu et le système Delix existants.
5. **Profil et Sac** — réunir les distinctions, objets possédés et apparences équipées dans une interface cohérente. Conserver le consentement mutuel pour les échanges.
6. **Espace personnel** — proposer ultérieurement un lieu personnalisable accessible physiquement depuis le Hub. Définir sa persistance et ses règles de visite avant sa mise en réseau.
7. **Événements sociaux** — ajouter progressivement des rendez-vous et activités collectives temporaires, avec une expérience solo viable.

## Principes de réalisation

- Livrer par étapes vérifiables en réutilisant les composants existants. Les étapes de la feuille de route sont des orientations, leur présence ne signifie pas qu’elles sont déjà implémentées.
- Privilégier les repères visuels intégrés au monde et les interactions physiques. Éviter les fenêtres intrusives et maintenir le HUD minimal.
- Préserver le classement, les récompenses, les achats, les équipements et les échanges lors des changements visuels.
- Préférer les géométries simples, textures mises en cache et animations légères. Vérifier les performances sur matériel modeste et en VR.
- Garder des destinations originales à MAMA. Utiliser OASIS comme référence d’ambition créative.

## UX & Diegetic Navigation (Strict Rule)

- **No action prompt cards or buttons in the HUD** for starting a mini-game, replaying, or returning to the Hub.
  - Never display buttons like `Commencer`, `Démarrer la partie`, `Rejouer`, or `Retour au Hub`.
  - Leave the player free to explore and discover the room without intrusive popups.
- **How actions work instead:**
  - **Enter / Exit scenes:** Walk physically through glowing 3D portals (`Portal.tsx`).
  - **Start / Replay a mini-game:** Walk onto the in-world glowing pad (`START` when `ready`, `REJOUER` when `won` / `lost`) with a `1200 ms` post-round cooldown so players never accidentally restart. On PC, `Entrée` / `Espace` shortcuts also work whenever modals (`? Tutoriel`, `Classement`) are closed.
  - **Minimal HUD:** Keep only a compact top status bar (score, timer, record) and, at the end of a round (`won` / `lost`), a single buttonless result banner.
  - **Documentation in-app:** Always document controls, portals, and mini-game start/replay rules inside the `? Tutoriel` modal (`src/components/UI/HUD.tsx`).

## Visual Continuity & Portal Transitions

- Keep the exact same background (`#0b0e14`), fog (`10`–`40`), lighting, and `ACESFilmicToneMapping` mounted across `hub` and every mini-game.
- Use the lightweight CSS opacity fade (`180 ms` total) in `src/App.tsx` — no heavy WebGL post-processing.
- Spawn players slightly inside the room **facing away from the arrival portal** (`yaw = 0`, facing `+Z`) with a shared `1000 ms` teleport cooldown and instant `CameraRig` snap (`snapRequestedRef` / `distanceToSquared > 16`).

## Performance & Compatibility (ThinkPad T440s, Mobile, WebXR)

- Keep `dpr={[1, 1.5]}` and avoid per-frame object allocations inside `useFrame`.
- Keep `resolve.dedupe: ['three']` in `vite.config.ts` so `three` is never duplicated.
- Never override camera pose or projection matrix while `gl.xr.isPresenting` is true.
- Prefer Web Audio API synthesis (`src/utils/sfx.ts`), cached procedural PBR `CanvasTexture` (`src/procedural/textures.ts`, `<= 512 px`), and 100% procedural geometry (`ProceduralAvatar.tsx`, `src/procedural/`) over heavy external `.glb` assets (the sole optional `.glb` exception is the personal avatar `/models/mama_self.glb` via `SelfAvatarGLB.tsx`).
- Never allow click-to-trade directly on 3D remote avatars; trades are initiated exclusively through the Sac (`InventoryBag.tsx`) with mutual consent and confirmation. Clicking a remote 3D avatar is strictly reserved for PvP attacks inside Vesper (`activeScene === 'vesper'`).

## Multiplayer (Colyseus)

- One isolated Colyseus room per scene (`hub`, `collecte`, `tir`, `shop`, `terre`) in `server/`.
- Leave the previous room cleanly (`await prevRoom.leave(true)`) before joining the next to prevent ghost players.
- Keep `server/package.json` on `"type": "commonjs"` and `server/tsconfig.json` with `"module": "CommonJS"` and `"useDefineForClassFields": false` (required by `@colyseus/core@0.16` and `@colyseus/schema@3` on Node v26).
- Always sanitize client messages (`nickname`, `color`, `avatarId`, `anim: 'idle' | 'walk' | 'run'`, bounds, score ranges) on the server.
- Movement sends are throttled (`~15 Hz` / `66 ms`); `anim` changes send immediately; leaderboard updates broadcast only on new valid records.
- The client must stay fully playable in solo mode if the Colyseus server is offline.

## Verification Commands

- Server type-check: `.\server\node_modules\.bin\tsc.cmd -p server/tsconfig.json`
- Client type-check: `.\node_modules\.bin\tsc.cmd -b`
- Client build: `.\node_modules\.bin\vite.cmd build`
- Lint: `.\node_modules\.bin\oxlint.cmd`
