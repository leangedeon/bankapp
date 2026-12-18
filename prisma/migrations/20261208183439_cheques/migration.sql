-- CreateEnum
CREATE TYPE "ChequeEstado" AS ENUM ('PENDIENTE', 'IMPUTADO');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AccionHistorial" ADD VALUE 'CHEQUE_IMPUTADO';
ALTER TYPE "AccionHistorial" ADD VALUE 'CHEQUE_REPROGRAMADO';
ALTER TYPE "AccionHistorial" ADD VALUE 'CHEQUE_A_CARTERA';

-- DropIndex
DROP INDEX "movimientos_medio_pago_fecha_pago_efectiva_idx";

-- AlterTable
ALTER TABLE "movimientos" ADD COLUMN     "cheque_estado" "ChequeEstado";

-- CreateIndex
CREATE INDEX "movimientos_cheque_estado_fecha_pago_efectiva_idx" ON "movimientos"("cheque_estado", "fecha_pago_efectiva");

-- Cheques ya cargados: quedan en cartera.
UPDATE "movimientos" SET "cheque_estado" = 'PENDIENTE' WHERE "medio_pago" = 'CHEQUE';

-- Todo cheque tiene estado; ningún otro medio lo tiene.
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_cheque_estado"
  CHECK (("medio_pago" = 'CHEQUE') = ("cheque_estado" IS NOT NULL));
