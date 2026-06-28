# Axon Link Drive

Application mobile de transport avec **negotiation de prix en temps reel** pour Niamey, Niger.

Inspire d'InDrive, adapte au marche nigerien avec paiement Mobile Money (MyNita).

## Stack technique

| Composant | Technologies |
|-----------|-------------|
| **Backend** | Node.js, Express, Prisma ORM, PostgreSQL, Socket.IO, JWT, Twilio (OTP) |
| **Mobile** | React Native, Expo 52, NativeWind, Zustand, TanStack Query, Socket.IO |
| **Admin** | React 18, Vite, Tailwind CSS, Recharts, React Router v6 |
| **Cartes** | OpenStreetMap (react-native-maps), Nominatim (geocoding), OSRM (routing) |
| **Paiement** | MyNita (Mobile Money Niger - Airtel Money, Zamani Cash) |

## Architecture

```
axonlink-drive/
├── backend/          # API REST + WebSocket
│   ├── prisma/       # Schema + migrations + seed
│   ├── src/
│   │   ├── controllers/   # 11 controllers
│   │   ├── routes/        # 12 routes
│   │   ├── services/      # Push, OSRM, MyNita, timeouts
│   │   ├── middlewares/   # Auth, rate limit, sanitize
│   │   └── socket/        # Socket.IO events
│   └── tests/        # Jest + Supertest
├── mobile/           # App React Native
│   └── src/
│       ├── screens/       # 20+ ecrans
│       ├── services/      # Socket, notifications, geocoding
│       ├── store/         # Zustand stores
│       └── components/    # Composants partages
├── admin/            # Dashboard web
│   └── src/
│       ├── pages/         # 8 pages
│       └── components/    # ErrorState, Skeleton
├── render.yaml       # Deploy Render (API + Admin + PostgreSQL)
└── .github/workflows/ci.yml  # CI/CD
```

## Fonctionnalites

### Passager
- Recherche avec geocoding Nominatim + suggestion de prix par distance
- Negociation multi-rounds avec countdown 5 min
- Suivi GPS temps reel avec ETA chauffeur
- Chat temps reel avec le chauffeur
- Notation 1-5 etoiles + tags qualite
- Recu de course partageable
- SOS urgence + partage de position
- Historique des courses

### Chauffeur
- Courses disponibles en temps reel
- Systeme d'offres + contre-offres
- GPS foreground + background tracking
- Wallet avec gains jour/semaine/mois
- Retrait Mobile Money (MyNita)
- Abonnement hebdo (1 500 F) / mensuel (5 000 F)
- Classement et profil public

### Admin (8 pages)
- Dashboard avec KPIs live (refresh 30s)
- Gestion courses + chauffeurs + avis + utilisateurs
- Revenus avec graphiques + repartition plans
- Export CSV (courses, revenus)
- Dispatch telephonique (creation manuelle)
- Journal d'activite en temps reel

### Securite
- Auth OTP SMS + JWT
- Rate limiting (OTP, offres, retraits, admin)
- Autorisation par role (PASSENGER, DRIVER, ADMIN)
- Sanitisation XSS globale
- Webhook MyNita avec signature HMAC
- Plafond retrait journalier (100 000 FCFA)

## Installation

### Prerequisites
- Node.js 20+
- PostgreSQL 15+
- npm ou yarn

### Backend

```bash
cd backend
cp .env.example .env
# Editer .env avec vos credentials (DATABASE_URL, JWT_SECRET, etc.)
npm install
npx prisma migrate dev
npm run seed          # Creer le compte admin
npm run dev           # Demarre sur le port 5000
```

### Mobile

```bash
cd mobile
npm install
# Editer app.json > extra > apiUrl avec votre IP locale
npx expo start
```

### Admin

```bash
cd admin
npm install
npm run dev           # Demarre sur le port 5173
```

### Tests

```bash
cd backend
npm test
```

## Deploiement

### Render (Backend + Admin)
Le fichier `render.yaml` configure automatiquement :
- Web service Node.js (API)
- Site statique (Admin dashboard)
- Base PostgreSQL

```bash
# Sur render.com → New Blueprint → pointer vers ce repo
```

### APK Android (EAS Build)
```bash
cd mobile
npx eas-cli login
npx eas build --platform android --profile preview
```

## Variables d'environnement

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | URL PostgreSQL |
| `JWT_SECRET` | Cle secrete JWT |
| `JWT_EXPIRES_IN` | Duree token (ex: `7d`) |
| `MYNITA_API_KEY` | Cle API MyNita |
| `MYNITA_SECRET` | Secret MyNita |
| `MYNITA_MERCHANT_ID` | ID marchand MyNita |
| `TWILIO_ACCOUNT_SID` | SID Twilio |
| `TWILIO_AUTH_TOKEN` | Token Twilio |
| `TWILIO_PHONE_NUMBER` | Numero Twilio |

## Modele economique

- **Abonnement chauffeur** : 1 500 FCFA/semaine ou 5 000 FCFA/mois
- **Paiement course** : en especes (chauffeur → passager)
- **Pas de commission** par course

## Licence

Projet prive - Axon Link Drive, Niamey, Niger
