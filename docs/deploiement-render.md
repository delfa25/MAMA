# Publier MAMA sur Render

Le fichier `render.yaml` décrit un serveur Colyseus gratuit et un site statique Vite. Les deux utilisent le même dépôt Git.

## Première publication

1. Publier le dépôt sur GitHub avec `render.yaml`, les deux fichiers `package-lock.json`, `src/`, `server/src/` et `public/`.
2. Dans Render, ouvrir **New → Blueprint**, puis sélectionner le dépôt et sa branche.
3. Render demande la valeur de `VITE_COLYSEUS_URL`. Si l’adresse du serveur n’est pas encore connue, utiliser provisoirement `wss://example.invalid`.
4. Lancer le déploiement et attendre que `mama-server` et `mama-web` soient disponibles.
5. Copier l’adresse publique HTTPS de `mama-server`. Dans les variables d’environnement de `mama-web`, remplacer la valeur provisoire par cette adresse avec le préfixe `wss://`. Par exemple `wss://mama-server-xxxx.onrender.com`.
6. Redéployer `mama-web` pour intégrer la nouvelle valeur au build.
7. Ouvrir l’adresse publique de `mama-web` et tester avec deux navigateurs.

La variable Vite est intégrée au moment de la compilation. Une modification de cette variable nécessite un nouveau build du site.

## Vérifications

- L’adresse HTTPS du serveur suivie de `/health` renvoie son état et les noms des rooms.
- Deux joueurs dans le Hub doivent se voir et pouvoir discuter.
- Les portails doivent permettre de rejoindre Terre, Vesper et Nacre.
- Le mode solo reste disponible si le serveur est temporairement indisponible.

## Limites du plan gratuit

Render peut mettre le serveur en veille après 15 minutes sans trafic entrant. Le réveil peut prendre environ une minute. Les services gratuits partagent un quota mensuel et les fichiers locaux du serveur ne sont pas persistants après redémarrage. L’économie et les récompenses de MAMA utilisent actuellement le stockage du navigateur.

Les conditions et quotas peuvent évoluer. Voir la [documentation Render sur les instances gratuites](https://render.com/docs/free) et la [référence Blueprint](https://render.com/docs/blueprint-spec).

## Développement local

Pour lancer le client et le serveur dans deux terminaux depuis la racine du projet

```powershell
npm ci
npm run dev
```

```powershell
Set-Location server
npm ci
npm run dev
```
