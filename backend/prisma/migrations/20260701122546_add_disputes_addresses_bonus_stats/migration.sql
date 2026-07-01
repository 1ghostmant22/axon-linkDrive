-- CreateTable
CREATE TABLE "RideDispute" (
    "id" TEXT NOT NULL,
    "rideId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "resolvedBy" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolution" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RideDispute_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SavedAddress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SavedAddress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BonusCampaign" (
    "id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "targetTrips" INTEGER NOT NULL,
    "bonusAmount" INTEGER NOT NULL,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdBy" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BonusCampaign_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BonusAchievement" (
    "id" TEXT NOT NULL,
    "campaignId" TEXT NOT NULL,
    "driverId" TEXT NOT NULL,
    "progress" INTEGER NOT NULL DEFAULT 0,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BonusAchievement_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "RideDispute_rideId_idx" ON "RideDispute"("rideId");

-- CreateIndex
CREATE INDEX "RideDispute_status_idx" ON "RideDispute"("status");

-- CreateIndex
CREATE INDEX "RideDispute_createdAt_idx" ON "RideDispute"("createdAt");

-- CreateIndex
CREATE INDEX "SavedAddress_userId_idx" ON "SavedAddress"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SavedAddress_userId_label_key" ON "SavedAddress"("userId", "label");

-- CreateIndex
CREATE INDEX "BonusCampaign_isActive_idx" ON "BonusCampaign"("isActive");

-- CreateIndex
CREATE INDEX "BonusCampaign_endDate_idx" ON "BonusCampaign"("endDate");

-- CreateIndex
CREATE INDEX "BonusAchievement_driverId_idx" ON "BonusAchievement"("driverId");

-- CreateIndex
CREATE UNIQUE INDEX "BonusAchievement_campaignId_driverId_key" ON "BonusAchievement"("campaignId", "driverId");

-- AddForeignKey
ALTER TABLE "BonusAchievement" ADD CONSTRAINT "BonusAchievement_campaignId_fkey" FOREIGN KEY ("campaignId") REFERENCES "BonusCampaign"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
