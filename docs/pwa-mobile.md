# MAMA sur mobile et en PWA

Le build de production génère un manifeste installable et un service worker. Les fichiers du jeu sont mis en cache lors de la première installation réussie.

## Utilisation

- Sur Android, ouvre le site dans Chrome, puis utilise **Installer MAMA** dans le tutoriel si le navigateur propose l’installation.
- Sur iPhone ou iPad, ouvre le site dans Safari, puis **Partager → Sur l’écran d’accueil**.
- Tourne l’appareil en paysage. Le joystick gauche déplace l’avatar et un glissement sur la scène oriente la caméra.
- En portrait, un rappel propose de tourner l’appareil. Il est possible de continuer en portrait.

La disponibilité de l’installation dépend du navigateur. Le mode hors ligne permet de charger les ressources mises en cache et de jouer en solo. Le multijoueur et les échanges nécessitent le serveur. Certaines ressources externes du moteur peuvent rester indisponibles hors ligne.

## Vérification

```powershell
npm run build
npm run preview
```

Pour tester l’installation sur téléphone, utilise l’adresse HTTPS du site publié sur Render. Le service worker est activé dans le build de production. Le serveur Vite de développement ne l’enregistre pas.

Sur Render, publie les changements du client et attends le nouveau build de `mama-web`. Après une mise à jour, ferme les anciennes fenêtres de MAMA pour permettre au nouveau service worker de prendre le relais.

Les icônes sont déjà générées dans `public/icons/`. Pour les recréer

```powershell
node scripts/generate-pwa-icons.mjs
```
