-- AlterTable: ajoute firebaseUid sur User (optionnel, unique)
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "firebaseUid" TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS "User_firebaseUid_key" ON "User"("firebaseUid");

-- AlterTable: ajoute attempts sur OtpCode
ALTER TABLE "OtpCode" ADD COLUMN IF NOT EXISTS "attempts" INTEGER NOT NULL DEFAULT 0;
