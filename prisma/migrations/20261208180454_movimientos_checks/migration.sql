-- Reglas de integridad que Prisma no expresa en el esquema.
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_importe_positivo" CHECK ("importe" > 0);
ALTER TABLE "movimientos" ADD CONSTRAINT "movimientos_rechazo_con_motivo"
  CHECK ("estado_control" <> 'RECHAZADO' OR "motivo_rechazo" IS NOT NULL);
