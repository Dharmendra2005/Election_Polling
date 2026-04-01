-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('OFFICER', 'ADMIN');

-- CreateTable
CREATE TABLE "Constituency" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Constituency_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Party" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Party_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VoteBatch" (
    "id" SERIAL NOT NULL,
    "constituencyId" INTEGER NOT NULL,
    "partyId" INTEGER NOT NULL,
    "votes" INTEGER NOT NULL,
    "batchNumber" INTEGER NOT NULL,
    "remarks" TEXT,
    "submittedById" INTEGER NOT NULL,
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "VoteBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ResultCorrection" (
    "id" SERIAL NOT NULL,
    "voteBatchId" INTEGER NOT NULL,
    "constituencyId" INTEGER NOT NULL,
    "partyId" INTEGER NOT NULL,
    "previousVotes" INTEGER NOT NULL,
    "correctedVotes" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "correctedById" INTEGER NOT NULL,
    "correctedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ResultCorrection_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "User"
    ADD COLUMN "role" "UserRole" NOT NULL DEFAULT 'OFFICER',
        ADD COLUMN "constituencyId" INTEGER,
    ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Backfill constituency for pre-existing users so NOT NULL + unique can be enforced safely.
INSERT INTO "Constituency" ("name", "code", "createdAt", "updatedAt")
SELECT
    CONCAT('Auto Constituency ', u."id"),
    CONCAT('AUTO-', u."id"),
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "User" u
LEFT JOIN "Constituency" c ON c."code" = CONCAT('AUTO-', u."id")
WHERE c."id" IS NULL;

UPDATE "User" u
SET "constituencyId" = c."id"
FROM "Constituency" c
WHERE c."code" = CONCAT('AUTO-', u."id")
    AND u."constituencyId" IS NULL;

ALTER TABLE "User"
        ALTER COLUMN "constituencyId" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Constituency_name_key" ON "Constituency"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Constituency_code_key" ON "Constituency"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Party_name_key" ON "Party"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Party_symbol_key" ON "Party"("symbol");

-- CreateIndex
CREATE INDEX "VoteBatch_constituencyId_partyId_idx" ON "VoteBatch"("constituencyId", "partyId");

-- CreateIndex
CREATE INDEX "VoteBatch_submittedById_idx" ON "VoteBatch"("submittedById");

-- CreateIndex
CREATE UNIQUE INDEX "VoteBatch_constituencyId_partyId_batchNumber_key" ON "VoteBatch"("constituencyId", "partyId", "batchNumber");

-- CreateIndex
CREATE INDEX "ResultCorrection_voteBatchId_idx" ON "ResultCorrection"("voteBatchId");

-- CreateIndex
CREATE INDEX "ResultCorrection_constituencyId_partyId_idx" ON "ResultCorrection"("constituencyId", "partyId");

-- CreateIndex
CREATE INDEX "ResultCorrection_correctedById_idx" ON "ResultCorrection"("correctedById");

-- CreateIndex
CREATE UNIQUE INDEX "User_constituencyId_key" ON "User"("constituencyId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_constituencyId_fkey" FOREIGN KEY ("constituencyId") REFERENCES "Constituency"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoteBatch" ADD CONSTRAINT "VoteBatch_constituencyId_fkey" FOREIGN KEY ("constituencyId") REFERENCES "Constituency"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoteBatch" ADD CONSTRAINT "VoteBatch_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "VoteBatch" ADD CONSTRAINT "VoteBatch_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultCorrection" ADD CONSTRAINT "ResultCorrection_voteBatchId_fkey" FOREIGN KEY ("voteBatchId") REFERENCES "VoteBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultCorrection" ADD CONSTRAINT "ResultCorrection_constituencyId_fkey" FOREIGN KEY ("constituencyId") REFERENCES "Constituency"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultCorrection" ADD CONSTRAINT "ResultCorrection_partyId_fkey" FOREIGN KEY ("partyId") REFERENCES "Party"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ResultCorrection" ADD CONSTRAINT "ResultCorrection_correctedById_fkey" FOREIGN KEY ("correctedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
