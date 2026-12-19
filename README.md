# Cold Chain web frontend

Interface opérateur React + TypeScript + Vite pour l'API Django Cold Chain. Elle parle uniquement à `/api/v1/` en same-origin (session Django + CSRF), donc aucune configuration CORS n'est nécessaire.

## Écrans

- Connexion et rôle de l'opérateur courant.
- Vue d'ensemble des réfrigérateurs : dernière mesure, humidité, âge de la mesure, plage autorisée, nombre d'incidents ouverts, badge de statut.
- Détail d'un réfrigérateur : plage en lecture seule, incidents ouverts, graphique température/humidité et tableau des mesures sur une période, export CSV des mesures (CEO/ADMIN).
- Liste des incidents ouverts (onglet Résolus et export CSV des incidents pour CEO/ADMIN).
- Timeline d'un incident : notifications, acquittement de sa propre notification, commentaire, suivi de l'escalade.

La gestion des comptes, rôles, réfrigérateurs, plages de température et le journal d'audit se fait dans l'administration Django (`/admin/`), pas dans cette application.

## Lancer en local

Démarrer d'abord le backend Django (racine du dépôt backend) :

```bash
python manage.py runserver 127.0.0.1:8000
```

Puis dans ce dossier :

```bash
bun install
bun run dev
```

Ouvrir l'URL Vite (par défaut `http://127.0.0.1:5173`). `vite.config.ts` proxifie `/api`, `/admin` et `/static` vers `127.0.0.1:8000`.

Créer les comptes et données de démo avec `python manage.py seed_demo_data` (comptes et données décrits dans le dépôt backend : `doc/first-run.md` et `doc/api/smoke-test.md`). Ne jamais copier de vrais identifiants dans cette application.

## Scripts

```bash
bun run dev        # serveur de développement avec proxy
bun run typecheck  # TypeScript
bun run test       # Vitest
bun run lint       # Oxlint
bun run build      # build de production dans dist/
```

## Notes

- Tailwind CSS est utilisé pour le style ; composants simples, pas de bibliothèque UI.
- Le badge de statut est purement présentationnel (`INACTIF` si le frigo est désactivé, `ALERTE` si un incident est ouvert, sinon `OK`) ; les incidents et l'escalade restent pilotés par le backend.
- L'historique et le graphique sont disponibles pour tout compte connecté ; les exports CSV et l'onglet Résolus sont réservés à `CEO`/`ADMIN`.
- Les données sont chargées au montage et via les boutons/rafraîchissements explicites ; la timeline d'incident se rafraîchit toutes les 5 secondes quand l'onglet est visible.
- En production/démo, le build statique `dist/` est servi par Caddy sur le même domaine que l'API (voir `deploy/README.md` du dépôt backend) : `BASE = "/api/v1"` reste relatif, aucune URL d'API à modifier.
