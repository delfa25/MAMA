# Persistance PostgreSQL & Authentification E-mail

Le serveur Colyseus utilise PostgreSQL si la variable `DATABASE_URL` est renseignée. Sans cette variable, il conserve son fonctionnement en mémoire (y compris pour les sessions d’authentification locales).

## Données

Les tables sont créées et migrées au démarrage si elles sont absentes.

| Table | Contenu |
| --- | --- |
| `players` | Profil, `email` unique (insensible à la casse), `password_hash` (`scrypt`), avatar, équipement et solde Delix |
| `auth_sessions` | Hash SHA-256 des jetons de session (expiration 30 jours, jamais stockés en clair) |
| `inventory_items` | Articles et quantités par profil |
| `wallet_ledger` | Mouvements de Delix (`welcome_bonus`, `shop_buy`, etc.) |
| `scores` | Historique des améliorations de score enregistrées |
| `leaderboard_entries` | Meilleur score par jeu et pseudo |

## Endpoints HTTP d’authentification

| Route | Méthode | Rôle |
| --- | --- | --- |
| `/auth/register` | `POST` | Crée un compte (`email`, `password` ≥ 8 car., `nickname`, `avatarId`) en transaction atomique (+100 DLX et skins de base) |
| `/auth/login` | `POST` | Vérifie le mot de passe en temps constant (`scrypt` + `timingSafeEqual`) et émet un jeton de session |
| `/auth/me` | `GET` | Retourne le profil authentifié (`Authorization: Bearer <token>`) |
| `/auth/logout` | `POST` | Révoque le jeton de session côté serveur |

Un **compte MAMA est obligatoire** pour entrer dans l’univers et rejoindre une room Colyseus. Lorsqu’un joueur est connecté :
- `onAuth` vérifie obligatoirement le jeton `authToken` avant d’autoriser la connexion (`AUTH_REQUIRED` sinon),
- le verrouillage anti-double session déconnecte proprement un ancien onglet du même compte,
- le solde `Delix` est envoyé uniquement au socket privé du joueur (`wallet_update`),
- le pseudo et l’apparence équipée sont sauvegardés automatiquement.

## État de l’intégration économique

Les classements et l’authentification e-mail (avec création de compte, session, pseudo et apparence) sont branchés sur PostgreSQL. Les achats en boutique, récompenses de planètes/mini-jeux et échanges P2P utilisent encore le cache client et seront reliés aux transactions serveur (`changeWallet`, `purchaseItem`) lors de l’étape suivante.

## Render

1. Créer une instance PostgreSQL et récupérer son URL de connexion dans Render.
2. Ouvrir **mama-server → Environment**.
3. Ajouter `DATABASE_URL` avec cette URL, puis enregistrer et redéployer le serveur.
4. Vérifier dans les logs que `PostgreSQL actif (auth persistante)` apparaît.

## Tests

Depuis la racine du projet (`c:\projects\mama`) :

```powershell
npm test --prefix server
```

Les tests unitaires d’authentification s’exécutent en mémoire. Le test d’intégration PostgreSQL est exécuté uniquement si `TEST_DATABASE_URL` désigne une base de test dédiée.
