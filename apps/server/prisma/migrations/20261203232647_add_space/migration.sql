-- CreateEnum
CREATE TYPE "SpaceOwnerType" AS ENUM ('WORLD', 'ORG', 'USER');

-- CreateTable
CREATE TABLE "Space" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "ownerType" "SpaceOwnerType" NOT NULL,
    "sizeX" INTEGER NOT NULL,
    "sizeY" INTEGER NOT NULL,
    "sizeZ" INTEGER NOT NULL,
    "spawnX" DOUBLE PRECISION NOT NULL,
    "spawnY" DOUBLE PRECISION NOT NULL,
    "spawnZ" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Space_pkey" PRIMARY KEY ("id")
);
