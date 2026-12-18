-- CreateEnum
CREATE TYPE "TipoCompromiso" AS ENUM ('PRESTAMO', 'LEASING', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoCompromiso" AS ENUM ('ACTIVO', 'FINALIZADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "EstadoCuota" AS ENUM ('PROYECTADA', 'PAGADA', 'ANULADA');

-- CreateTable
CREATE TABLE "compromisos" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoCompromiso" NOT NULL,
    "descripcion" TEXT NOT NULL,
    "tipo_movimiento" "TipoMovimiento" NOT NULL DEFAULT 'EGRESO',
    "cuenta_moneda_id" INTEGER NOT NULL,
    "cuenta_contable_id" INTEGER NOT NULL,
    "medio_pago" "MedioPago" NOT NULL DEFAULT 'DEBITO_AUTOMATICO',
    "cantidad_cuotas" INTEGER NOT NULL,
    "observaciones" TEXT,
    "estado" "EstadoCompromiso" NOT NULL DEFAULT 'ACTIVO',
    "creado_por_id" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "compromisos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuotas" (
    "id" SERIAL NOT NULL,
    "compromiso_id" INTEGER NOT NULL,
    "numero" INTEGER NOT NULL,
    "fecha_original" DATE NOT NULL,
    "fecha" DATE NOT NULL,
    "importe_original" DECIMAL(18,2) NOT NULL,
    "importe" DECIMAL(18,2) NOT NULL,
    "estado" "EstadoCuota" NOT NULL DEFAULT 'PROYECTADA',
    "movimiento_id" INTEGER,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cuotas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "compromisos_cuenta_moneda_id_estado_idx" ON "compromisos"("cuenta_moneda_id", "estado");

-- CreateIndex
CREATE UNIQUE INDEX "cuotas_movimiento_id_key" ON "cuotas"("movimiento_id");

-- CreateIndex
CREATE INDEX "cuotas_estado_fecha_idx" ON "cuotas"("estado", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "cuotas_compromiso_id_numero_key" ON "cuotas"("compromiso_id", "numero");

-- AddForeignKey
ALTER TABLE "compromisos" ADD CONSTRAINT "compromisos_cuenta_moneda_id_fkey" FOREIGN KEY ("cuenta_moneda_id") REFERENCES "cuentas_moneda"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compromisos" ADD CONSTRAINT "compromisos_cuenta_contable_id_fkey" FOREIGN KEY ("cuenta_contable_id") REFERENCES "cuentas_contables"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compromisos" ADD CONSTRAINT "compromisos_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuotas" ADD CONSTRAINT "cuotas_compromiso_id_fkey" FOREIGN KEY ("compromiso_id") REFERENCES "compromisos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuotas" ADD CONSTRAINT "cuotas_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "compromisos" ADD CONSTRAINT "compromisos_cuotas_positivas" CHECK ("cantidad_cuotas" BETWEEN 1 AND 600);
ALTER TABLE "cuotas" ADD CONSTRAINT "cuotas_importe_positivo" CHECK ("importe" > 0 AND "importe_original" > 0);
ALTER TABLE "cuotas" ADD CONSTRAINT "cuotas_pagada_con_movimiento" CHECK (("estado" = 'PAGADA') = ("movimiento_id" IS NOT NULL));
