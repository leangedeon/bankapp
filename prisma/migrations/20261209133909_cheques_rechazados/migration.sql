-- AlterEnum
ALTER TYPE "AccionHistorial" ADD VALUE 'CHEQUE_RECHAZADO';

-- AlterEnum
ALTER TYPE "ChequeEstado" ADD VALUE 'RECHAZADO';

-- AlterTable
ALTER TABLE "movimientos" ADD COLUMN     "cheque_motivo_rechazo" TEXT,
ADD COLUMN     "cheque_rechazado_en" DATE;

-- Un cheque rechazado siempre tiene fecha y motivo de rechazo.
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_cheque_rechazo"
  CHECK ((COALESCE("cheque_estado"::text, '') = 'RECHAZADO') = ("cheque_rechazado_en" IS NOT NULL AND "cheque_motivo_rechazo" IS NOT NULL));
CREATE INDEX "movimientos_cheque_rechazado_en_idx" ON "movimientos"("cheque_rechazado_en") WHERE "cheque_rechazado_en" IS NOT NULL;
