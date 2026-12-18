-- CreateEnum
CREATE TYPE "TipoMovimiento" AS ENUM ('INGRESO', 'EGRESO');

-- CreateEnum
CREATE TYPE "MedioPago" AS ENUM ('EFECTIVO', 'CHEQUE', 'TRANSFERENCIA', 'DEBITO_AUTOMATICO', 'GASTO_BANCARIO');

-- CreateEnum
CREATE TYPE "TipoCheque" AS ENUM ('FISICO', 'ELECTRONICO');

-- CreateEnum
CREATE TYPE "EstadoControl" AS ENUM ('PENDIENTE', 'APROBADO', 'RECHAZADO');

-- CreateEnum
CREATE TYPE "EstadoConciliacion" AS ENUM ('SIN_CONCILIAR', 'CONCILIADO');

-- CreateEnum
CREATE TYPE "AccionHistorial" AS ENUM ('CREACION', 'EDICION', 'APROBACION', 'RECHAZO', 'REENVIO');

-- CreateTable
CREATE TABLE "movimientos" (
    "id" SERIAL NOT NULL,
    "tipo" "TipoMovimiento" NOT NULL,
    "cuenta_moneda_id" INTEGER NOT NULL,
    "cuenta_contable_id" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "importe" DECIMAL(18,2) NOT NULL,
    "detalle" TEXT NOT NULL,
    "detalle_original" TEXT NOT NULL,
    "medio_pago" "MedioPago" NOT NULL,
    "cheque_tipo" "TipoCheque",
    "numero_cheque" TEXT,
    "fecha_pago_original" DATE,
    "fecha_pago_efectiva" DATE,
    "codigo_cliente" INTEGER,
    "numero_recibo" TEXT,
    "numero_orden_pago" TEXT,
    "observaciones" TEXT,
    "estado_control" "EstadoControl" NOT NULL DEFAULT 'PENDIENTE',
    "motivo_rechazo" TEXT,
    "controlado_por_id" INTEGER,
    "controlado_en" TIMESTAMP(3),
    "estado_conciliacion" "EstadoConciliacion" NOT NULL DEFAULT 'SIN_CONCILIAR',
    "creado_por_id" INTEGER NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "movimientos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimiento_historial" (
    "id" BIGSERIAL NOT NULL,
    "movimiento_id" INTEGER NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "accion" "AccionHistorial" NOT NULL,
    "cambios" JSONB,
    "comentario" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimiento_historial_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "movimientos_cuenta_moneda_id_fecha_idx" ON "movimientos"("cuenta_moneda_id", "fecha");

-- CreateIndex
CREATE INDEX "movimientos_estado_control_cuenta_moneda_id_idx" ON "movimientos"("estado_control", "cuenta_moneda_id");

-- CreateIndex
CREATE INDEX "movimientos_cuenta_contable_id_fecha_idx" ON "movimientos"("cuenta_contable_id", "fecha");

-- CreateIndex
CREATE INDEX "movimientos_medio_pago_fecha_pago_efectiva_idx" ON "movimientos"("medio_pago", "fecha_pago_efectiva");

-- CreateIndex
CREATE INDEX "movimiento_historial_movimiento_id_fecha_idx" ON "movimiento_historial"("movimiento_id", "fecha");

-- AddForeignKey
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_cuenta_moneda_id_fkey" FOREIGN KEY ("cuenta_moneda_id") REFERENCES "cuentas_moneda"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_cuenta_contable_id_fkey" FOREIGN KEY ("cuenta_contable_id") REFERENCES "cuentas_contables"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_controlado_por_id_fkey" FOREIGN KEY ("controlado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_historial" ADD CONSTRAINT "movimiento_historial_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimiento_historial" ADD CONSTRAINT "movimiento_historial_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
