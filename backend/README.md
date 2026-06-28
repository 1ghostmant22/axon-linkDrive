# Axon Link Drive — Backend

API Node.js pour la plateforme de transport avec négociation de prix en temps réel.

## Stack
- Node.js + Express
- Prisma ORM + PostgreSQL
- Socket.IO (négociation temps réel)
- Redis (cache sessions)
- JWT + OTP SMS (Twilio)
- Cloudinary (photos)

## Lancer le projet

```bash
cp .env.example .env
# Remplir les variables
npm install
npx prisma migrate dev --name init
npm run dev
```

## Architecture Socket.IO

Les événements clés de la négociation :
- `ride:created` → notifie les chauffeurs disponibles
- `offer:made` → chauffeur fait une offre au passager
- `offer:counter` → passager contre-offre au chauffeur
- `offer:accepted` → course confirmée, retire le chauffeur des disponibles
- `driver:location` → broadcast GPS en cours de trajet

## Déploiement
Railway ou Render (ajouter Redis add-on).
