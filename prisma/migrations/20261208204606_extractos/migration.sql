-- CreateEnum
CREATE TYPE "EstadoExtracto" AS ENUM ('REVISION', 'CONFIRMADO');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AccionHistorial" ADD VALUE 'CONCILIACION';
ALTER TYPE "AccionHistorial" ADD VALUE 'DESCONCILIACION';

-- AlterTable
ALTER TABLE "movimientos" ADD COLUMN     "detalle_extracto" TEXT;

-- CreateTable
CREATE TABLE "extractos" (
    "id" SERIAL NOT NULL,
    "cuenta_moneda_id" INTEGER NOT NULL,
    "banco" TEXT NOT NULL,
    "formato" TEXT NOT NULL,
    "numero_cuenta" TEXT,
    "cbu" TEXT,
    "desde" DATE,
    "hasta" DATE,
    "saldo_inicial" DECIMAL(18,2),
    "saldo_final" DECIMAL(18,2),
    "validacion_ok" BOOLEAN NOT NULL DEFAULT false,
    "advertencias" JSONB,
    "estado" "EstadoExtracto" NOT NULL DEFAULT 'REVISION',
    "archivo_nombre" TEXT NOT NULL,
    "archivo_hash" TEXT NOT NULL,
    "archivo" BYTEA NOT NULL,
    "creado_por_id" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "confirmado_por_id" INTEGER,
    "confirmado_en" TIMESTAMP(3),

    CONSTRAINT "extractos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "extracto_lineas" (
    "id" SERIAL NOT NULL,
    "extracto_id" INTEGER NOT NULL,
    "orden" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "referencia" TEXT,
    "concepto" TEXT NOT NULL,
    "detalle" TEXT,
    "importe" DECIMAL(18,2) NOT NULL,
    "saldo" DECIMAL(18,2),
    "pagina" INTEGER,
    "editada" BOOLEAN NOT NULL DEFAULT false,
    "ignorada" BOOLEAN NOT NULL DEFAULT false,
    "nota" TEXT,
    "movimiento_id" INTEGER,
    "conciliada_por_id" INTEGER,
    "conciliada_en" TIMESTAMP(3),

    CONSTRAINT "extracto_lineas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "extractos_cuenta_moneda_id_desde_idx" ON "extractos"("cuenta_moneda_id", "desde");

-- CreateIndex
CREATE UNIQUE INDEX "extractos_cuenta_moneda_id_archivo_hash_key" ON "extractos"("cuenta_moneda_id", "archivo_hash");

-- CreateIndex
CREATE UNIQUE INDEX "extracto_lineas_movimiento_id_key" ON "extracto_lineas"("movimiento_id");

-- CreateIndex
CREATE INDEX "extracto_lineas_extracto_id_movimiento_id_idx" ON "extracto_lineas"("extracto_id", "movimiento_id");

-- CreateIndex
CREATE UNIQUE INDEX "extracto_lineas_extracto_id_orden_key" ON "extracto_lineas"("extracto_id", "orden");

-- AddForeignKey
ALTER TABLE "extractos" ADD CONSTRAINT "extractos_cuenta_moneda_id_fkey" FOREIGN KEY ("cuenta_moneda_id") REFERENCES "cuentas_moneda"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extractos" ADD CONSTRAINT "extractos_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extractos" ADD CONSTRAINT "extractos_confirmado_por_id_fkey" FOREIGN KEY ("confirmado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extracto_lineas" ADD CONSTRAINT "extracto_lineas_extracto_id_fkey" FOREIGN KEY ("extracto_id") REFERENCES "extractos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extracto_lineas" ADD CONSTRAINT "extracto_lineas_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extracto_lineas" ADD CONSTRAINT "extracto_lineas_conciliada_por_id_fkey" FOREIGN KEY ("conciliada_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;
