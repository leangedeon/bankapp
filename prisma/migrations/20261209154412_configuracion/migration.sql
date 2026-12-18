-- CreateEnum
CREATE TYPE "OrigenBackup" AS ENUM ('PROGRAMADO', 'MANUAL');

-- CreateTable
CREATE TABLE "configuracion" (
    "clave" TEXT NOT NULL,
    "valor" JSONB NOT NULL,
    "actualizado_en" TIMESTAMP(3) NOT NULL,
    "actualizado_por_id" INTEGER,

    CONSTRAINT "configuracion_pkey" PRIMARY KEY ("clave")
);

-- CreateTable
CREATE TABLE "backups" (
    "id" SERIAL NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "origen" "OrigenBackup" NOT NULL,
    "archivo" TEXT,
    "bytes" BIGINT,
    "ok" BOOLEAN NOT NULL,
    "mensaje" TEXT,

    CONSTRAINT "backups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "backups_fecha_idx" ON "backups"("fecha");

-- AddForeignKey
ALTER TABLE "configuracion" ADD CONSTRAINT "configuracion_actualizado_por_id_fkey" FOREIGN KEY ("actualizado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
