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
| `player_best_scores` | Records personnels par compte et activité |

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
- chaque entrée dans le Hub, une planète, une activité ou la Boutique recharge le profil serveur avant de resynchroniser le client,
- le solde `Delix` est envoyé uniquement au socket privé du joueur (`wallet_update`),
- les achats, récompenses, pièces Vesper, échanges et transferts d’objets sont validés côté serveur et sauvegardés automatiquement,
- le pseudo, l’apparence équipée et les records personnels sont sauvegardés automatiquement,
- le Sac propose aussi **Sauvegarder** pour forcer une sauvegarde du profil; la position/scène du joueur n’est pas sauvegardée.

## État de l’intégration économique

Les classements, l’authentification e-mail, les achats, les échanges et les mouvements de Delix utilisent PostgreSQL lorsqu’il est configuré. Sans `DATABASE_URL`, les comptes et les soldes restent en mémoire sur le serveur et ne survivent pas à son redémarrage; le client conserve aussi son cache local pour le mode solo.

## Render

1. Dans Render, créer une base **PostgreSQL** dans la même région que `mama-server`.
2. Ouvrir la page de cette base et copier son **Internal Database URL**.
3. Ouvrir **mama-server → Environment**, puis ajouter `DATABASE_URL` avec cette URL. Ne pas ajouter cette variable à `mama-web`.
4. Enregistrer et redéployer `mama-server`.
5. Ouvrir `https://<adresse-de-mama-server>/health` : la réponse doit contenir `"persistent": true`. Les logs doivent aussi afficher `PostgreSQL actif (auth persistante)`.

Les comptes et soldes créés avant la configuration de PostgreSQL, en mode mémoire, ne sont pas migrés automatiquement vers la base.

## Tests

Depuis la racine du projet (`c:\projects\mama`) :

```powershell
npm test --prefix server
```

Les tests unitaires d’authentification s’exécutent en mémoire. Le test d’intégration PostgreSQL est exécuté uniquement si `TEST_DATABASE_URL` désigne une base de test dédiée.
