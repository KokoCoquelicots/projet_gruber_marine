# Vigie — Observatoire communautaire des pollutions (TP 06)

Application web **Angular 21 (Standalone)** connectée à une **API REST Node.js / Sequelize / PostgreSQL**, enrichie d’une gestion d’état globale persistante avec **NGXS** et d’une cartographie **Three.js** interactive (globe terrestre 3D avec bascule automatique en vue satellite HD au zoom).

---

## Fonctionnalités principales

- **Signalements de pollution (CRUD complet)** : consultation, recherche multicritère (texte, type, dates), création, modification et suppression.
- **Globe terrestre 3D & Vue Satellite HD** :
  - Affichage des signalements sous forme de marqueurs lumineux géolocalisés (`latitude` / `longitude`).
  - Zoom logarithmique haute précision avec chargement pyramidal de tuiles satellites HD et géocodage automatique des villes à la saisie.
- **Gestion des favoris persistants (TP 06 — NGXS)** :
  - Store `FavoritesState` (`front/src/app/core/states/favorites/`) avec opérations strictement immuables : `AddFavorite`, `RemoveFavorite`, `ToggleFavorite` et `ClearFavorites`.
  - Sélecteurs mémorisés (`items`, `countFavorites`, `favoriteIds`, `isFavorite`) consommés via `store.selectSignal()`.
  - Boutons contextuels d’épinglage sur les cartes de la liste et la fiche détaillée, notifications discrètes (toasts), compteur temps réel dans le header et page dédiée **`/favoris`** avec purge globale confirmée.
  - Persistance automatique côté client dans le `localStorage` via `@ngxs/storage-plugin` (`keys: ['auth', 'favorites']`).
- **Authentification simulée & Sécurisation des routes (NGXS)** :
  - Store `AuthState` (`[Auth] Login` / `[Auth] Logout`) persisté dans le `localStorage` et protection des routes d’édition/administration par le guard fonctionnel `authGuard`.
- **Évaluation de la dangerosité** :
  - Enum `PollutionLevel`, pipe personnalisée `PollutionLevelPipe` (`Faible`, `Modérée`, `Élevée`, `Dangereuse`) et directive `HighlightPollutionDirective`.

---

## Prérequis & Installation

- **Node.js 20+** et **npm**
- Une base de données **PostgreSQL** (locale ou hébergée sur Render)

Installation des dépendances :

```bash
cd api && npm ci
cd ../front && npm ci
```

---

## Configuration PostgreSQL & Lancement en local

### 1. API Backend (`http://localhost:3000/api`)

Créez un fichier **`api/.env`** (ignoré par Git via `api/.gitignore`) contenant l’URL externe de votre base PostgreSQL :

```env
DATABASE_URL="postgresql://USER:PASSWORD@HOST/DATABASE"
DATABASE_SSL=true
```

> Utilisez `DATABASE_SSL=true` pour une base PostgreSQL hébergée sur Render (External Database URL). Pour une base PostgreSQL locale sans SSL, définissez `DATABASE_SSL=false`.

Lancez ensuite l’API en chargeant le fichier `.env` :

```bash
cd api
node --env-file=.env src/server.js
```

Au premier démarrage, l’API initialise automatiquement les tables `users` et `pollution` et insère deux signalements d’exemple si la table `pollution` est vide.

### 2. Frontend Angular (`http://localhost:4200`)

Dans un second terminal :

```bash
cd front
npm start
```

Les URLs de l’API sont configurées dans `front/src/environments/environment.ts` (développement) et `front/src/environments/environment.prod.ts` (production).

---

## Déploiement sur Render

Le fichier `render.yaml` décrit l’infrastructure Render (base PostgreSQL, service web Node `vigie-api` et site statique Angular `vigie`).

Lors d’un changement de base PostgreSQL sur Render :
1. Dans le **Dashboard Render** → service **`vigie-api`** → **Environment**, remplacez `DATABASE_URL` par la nouvelle **Internal Database URL** (et conservez `DATABASE_SSL=true`).
2. En local dans `api/.env`, utilisez l’**External Database URL** correspondante.

---

## Endpoints de l’API REST

- `GET /api/pollutions` : lister tous les signalements
- `GET /api/pollutions/:id` : consulter le détail d’un signalement
- `POST /api/pollutions` : créer un signalement
- `PUT /api/pollutions/:id` : modifier un signalement
- `DELETE /api/pollutions/:id` : supprimer un signalement
- `GET /api/users` / `POST /api/users` / `DELETE /api/users/:id` : gérer les utilisateurs (mots de passe hachés avec `scrypt`, jamais exposés)
- `POST /api/users/authenticate` : vérification pédagogique des identifiants

---

## Tests & Build de production

- **Frontend Angular (Vitest + Build)** :
  ```bash
  cd front
  npm test -- --watch=false
  npm run build
  ```
- **API Backend (Node test runner)** :
  ```bash
  cd api
  npm test
  ```
