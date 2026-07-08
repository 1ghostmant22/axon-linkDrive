-- AlterTable
ALTER TABLE "Ride" ADD COLUMN     "paymentReference" TEXT,
ADD COLUMN     "paymentStatus" TEXT NOT NULL DEFAULT 'UNPAID',
ADD COLUMN     "platformFee" INTEGER NOT NULL DEFAULT 0;
