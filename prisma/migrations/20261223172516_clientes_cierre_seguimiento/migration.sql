-- AlterTable
ALTER TABLE "cuentas_moneda" ADD COLUMN     "cierre_en" TIMESTAMP(3),
ADD COLUMN     "cierre_por_id" INTEGER,
ADD COLUMN     "fecha_cierre" DATE;

-- AlterTable
ALTER TABLE "movimientos" ADD COLUMN     "cliente_id" INTEGER;

-- CreateTable
CREATE TABLE "clientes" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "creado_en" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "creado_por_id" INTEGER,

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cheque_seguimientos" (
    "movimiento_id" INTEGER NOT NULL,
    "entregado_a" TEXT,
    "fecha_entrega" DATE,
    "nota_debito_numero" TEXT,
    "nota_debito_fecha" DATE,
    "fecha_pago_proveedor" DATE,
    "numero_orden_pago" TEXT,
    "fecha_cobro" DATE,
    "fecha_devolucion" DATE,
    "cerrado" BOOLEAN NOT NULL DEFAULT false,
    "cerrado_por_id" INTEGER,
    "cerrado_en" TIMESTAMP(3),
    "actualizado_en" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cheque_seguimientos_pkey" PRIMARY KEY ("movimiento_id")
);

-- CreateTable
CREATE TABLE "cheque_notas" (
    "id" SERIAL NOT NULL,
    "movimiento_id" INTEGER NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "fecha" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cheque_notas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "clientes_clave_key" ON "clientes"("clave");

-- CreateIndex
CREATE INDEX "cheque_seguimientos_cerrado_idx" ON "cheque_seguimientos"("cerrado");

-- CreateIndex
CREATE INDEX "cheque_notas_movimiento_id_fecha_idx" ON "cheque_notas"("movimiento_id", "fecha");

-- CreateIndex
CREATE INDEX "movimientos_cliente_id_idx" ON "movimientos"("cliente_id");

-- AddForeignKey
ALTER TABLE "cuentas_moneda" ADD CONSTRAINT "cuentas_moneda_cierre_por_id_fkey" FOREIGN KEY ("cierre_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cheque_seguimientos" ADD CONSTRAINT "cheque_seguimientos_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cheque_seguimientos" ADD CONSTRAINT "cheque_seguimientos_cerrado_por_id_fkey" FOREIGN KEY ("cerrado_por_id") REFERENCES "usuarios"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cheque_notas" ADD CONSTRAINT "cheque_notas_movimiento_id_fkey" FOREIGN KEY ("movimiento_id") REFERENCES "movimientos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cheque_notas" ADD CONSTRAINT "cheque_notas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
