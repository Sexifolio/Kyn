# Akwè — Connaissez vos chiffres / Know your numbers

Deux outils Fraoly pour savoir où va l'argent. Site statique, sans étape de build.

| Adresse | Contenu |
| --- | --- |
| `/` | Page d'accueil Akwè (FR / EN). Permet toujours de choisir son outil. |
| `/che/` | **Akwè Ché** — finances perso (ex Fraoly Finance). Comptes et données dans Supabase. `/che/?mode=signup` ouvre la création de compte. |
| `/biz/` | **Akwè Biz** — finances d'un business : ventes et dépenses, coût de revient, charges fixes et point mort, capital et investissement de départ, caisses et dettes, simulations enregistrées. Même compte Akwè que Ché. |
| `/brand/` | Logos (SVG, texte en Aharoni Bold vectorisé, aucune police à charger) et PNG. |

Tagline commune : **Connaissez vos chiffres** en français, **Know your numbers** en anglais (jamais dans un logo). Couleurs : Ché `#00D4A0`, Biz `#FEE103`.

## Logos (`brand/`)

- `akwe-che.svg`, `akwe-biz.svg`, `akwe.svg` : fonds sombres
- `akwe-che-light.svg`, `akwe-biz-light.svg`, `akwe-light.svg` : fonds clairs
- `akwe-che-white.svg`, `akwe-biz-white.svg` : une couleur, sur photo ou couleur
- `akwe-che-mark.svg`, `akwe-biz-mark.svg` : symbole seul (favicons)

Même construction que Catalog by Fraoly : symbole Fraoly, nom du produit (hauteur de capitale = bloc
haut du symbole), « Fraoly » dessous (hauteur de capitale = rangée basse du symbole).

## Données : ne pas changer

- Akwè Ché garde la session sous `kyn-finance-auth` et l'identifiant de sauvegarde `fraoly-finance`.
- Akwè Biz partage la session de Ché (`kyn-finance-auth`) : une connexion ouvre les deux apps. Copie hors ligne par compte sous `akwe-biz.book.<id>`. L’ancien livre sans compte (`kyn_state_compat_v6`) n’est plus écrit : ses projets sont ajoutés au compte à la première connexion.
Changer ces clés déconnecterait les utilisateurs ou rendrait les sauvegardes illisibles.

## Mise en ligne

1. **Netlify** : Add new site → Import from GitHub → `Sexifolio/Kyn`. Build command vide, publish `.`
   (déjà dans `netlify.toml`).
2. **Netlify → Domain management** : ajouter `finance.fraoly.com`.
3. **Cloudflare → DNS** : `CNAME finance → <nom-du-site>.netlify.app`.
4. **Supabase → Authentication → URL Configuration** (projet `tegqyvgswaoiwvcqikcq`) :
   Site URL `https://finance.fraoly.com/che/`, Redirect URLs `https://finance.fraoly.com/**`
   (garder `https://fraoly.com/finance**` pendant la transition).
5. Ensuite, publier la branche `finance-subdomain` de `Sexifolio/Fraoly` : redirection de
   `fraoly.com/finance` vers `finance.fraoly.com/che/` et liens de la page d'accueil.

Une session ouverte sur `fraoly.com/finance` ne passe pas sur `finance.fraoly.com` : chacun se
reconnecte une fois, les données restent dans le compte.

## À régler avant de promouvoir

- **Inscription Akwè Ché** : Google désactivé et confirmation e-mail obligatoire ; sans SMTP
  personnalisé (ex. Resend), un nouvel inscrit ne reçoit pas l'e-mail de confirmation.
- **Chiffrement** : exécuter `supabase/akwe-privacy.sql` (effacement des anciennes sauvegardes à l’activation).
- **Akwè Biz** : exécuter `supabase/biz-schema.sql` dans l’éditeur SQL Supabase (tables `kyn_biz_state` et `kyn_biz_snapshots`, distinctes de Ché). Sans ces tables, Biz garde tout sur l’appareil et affiche « Gardé sur cet appareil ». L’inscription dépend de la même configuration e-mail que Ché.
- **Aharoni** est une police Microsoft : les logos sont vectorisés (aucun fichier de police servi).
  Pour l'utiliser comme police web, il faut une licence web.

## Confidentialité : chiffrement de bout en bout et pause de la synchro

Réglages des deux apps → **Confidentialité**. Un seul réglage par compte, pour Ché et Biz.

- **Chiffrement de bout en bout (facultatif)** : l’utilisateur choisit une phrase secrète et reçoit une
  clé de secours. Une clé de données aléatoire (AES-256-GCM) chiffre la copie cloud sur l’appareil avant
  l’envoi. Elle n’est stockée dans le compte (`user_metadata.akwe_e2ee`) que sous forme chiffrée, par la
  phrase (PBKDF2-SHA256, 600 000 tours) et par la clé de secours. La phrase et la clé de secours ne
  quittent jamais l’appareil : dans la base, on ne voit que `{ akwe_e2ee: 1, iv, ct }`.
  - À l’activation, les deux copies cloud (Ché et Biz) sont chiffrées, puis les anciennes sauvegardes
    lisibles sont effacées (`supabase/akwe-privacy.sql`, à exécuter une fois).
  - Nouvel appareil : la phrase (ou la clé de secours) est demandée une fois ; la clé est gardée à côté
    de la copie locale et effacée à la déconnexion.
  - Phrase ET clé de secours perdues = copie cloud illisible pour toujours (les appareils gardent la leur).
  - Désactiver garde les clés (marquées `off`) pour que les anciennes copies chiffrées restent lisibles.
  - Limite : le profil (pseudo, e-mail, pays…) et les dates/tailles des sauvegardes restent visibles. Le
    chiffrement protège contre la lecture de la base ; celui qui contrôle le code de l’app pourrait le
    modifier, comme pour toute app web.
- **Pause de la synchro** : `user_metadata.akwe_sync_paused`. Rien n’est envoyé ni reçu, sur tous les
  appareils, pour les deux apps ; la copie cloud reste telle quelle. À la reprise, les changements partent ;
  si deux appareils ont changé, l’app demande quelle version garder.
- Code commun : `shared/akwe-crypto.js` (testé dans `tests/akwe-crypto.test.mjs`).

## Série quotidienne et catégories

- **Série** (Ché et Biz, logique partagée dans `shared/akwe-streak.js`) : un jour compte quand on y note une opération, ou quand on touche « Rien à noter aujourd’hui ». Ces jours vides sont gardés dans les données synchronisées (`db.quietDays` pour Ché, `book.quietDays` pour Biz). Paliers fêtés une fois : 3, 7, 14, 30, 50, 100… jours.
- **Catégories de Ché** : une seule liste, valable pour les dépenses comme pour les revenus (Gérer → Catégories). Icônes Font Awesome (`fa`), l’emoji d’origine reste dans `icon` pour les anciennes versions. Deux catégories du même nom sont fusionnées au chargement ; une fusion laisse un alias (`db.catAliases`) pour que les anciennes références (simulations) retrouvent la catégorie.

## Akwè Biz — fichiers

- `biz/ledger.mjs` : modèle et calculs purs (coût de revient par lot, point mort, mise récupérée, charges du mois, simulations), testés dans `tests/`.
- `biz/storage.mjs` : compte (connexion, inscription, mot de passe, profil dans les métadonnées du compte), copie hors ligne et synchro avec contrôle de version.
- `biz/app.mjs` + `biz/biz.css` : interface, même système visuel que Ché avec le jaune Biz.
- Profil (pseudo, nom, WhatsApp, pays, ville, couleur) : métadonnées du compte Supabase, donc partagé avec Ché.
- Tests : `node --test tests/*.test.mjs`.

## Historique

- `che/` vient de `Sexifolio/Fraoly/finance/index.html` (commit 12bf835), renommé Akwè Ché.
- `biz/` vient de l'ancien `index.html` de ce repo (KYN v7), renommé Akwè Biz ; données d'exemple
  neutres au premier lancement.
- `kynow.html` (ancienne version « Clarity ») retiré : remplacé par Akwè Ché.

## Apparence / Appearance
The public site, blog/calculators, Akwè Ché and Akwè Biz share the device-local `akwe:appearance` preference. Dark remains the default; Light and System are available in app settings and public footers. Changes apply immediately and sync across same-origin tabs through the storage event. The preference is independent of financial/account records and does not sync between devices. Existing light logo variants and semantic palettes preserve the green/yellow identities. Biz caches the theme script, stylesheet and light logo for offline use. Run `node --test tests/theme.test.mjs` for preference regression checks.
