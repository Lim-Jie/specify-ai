-- CreateTable
CREATE TABLE "github_app" (
    "id" TEXT NOT NULL DEFAULT 'instance',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "appId" INTEGER NOT NULL,
    "clientId" TEXT NOT NULL,
    "secretsCiphertext" TEXT NOT NULL,

    CONSTRAINT "github_app_pkey" PRIMARY KEY ("id")
);

