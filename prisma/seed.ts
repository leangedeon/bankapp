// Crea el usuario Administrador inicial si todavía no existe ninguno.
// Idempotente: se puede correr en cada deploy.
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const prisma = new PrismaClient({
  adapter: new PrismaPg(process.env.DATABASE_URL!),
});

async function main() {
  const admins = await prisma.usuario.count({ where: { rol: "ADMINISTRADOR" } });
  if (admins > 0) {
    console.log("Seed: ya existe un administrador, nada que hacer.");
    return;
  }

  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error("Seed: definí ADMIN_EMAIL y ADMIN_PASSWORD para crear el administrador inicial.");
  }
  if (password.length < 10) {
    throw new Error("Seed: ADMIN_PASSWORD debe tener al menos 10 caracteres.");
  }

  const usuario = await prisma.usuario.create({
    data: {
      email: email.toLowerCase(),
      nombre: "Administrador",
      passwordHash: await bcrypt.hash(password, 12),
      rol: "ADMINISTRADOR",
      veTablero: true,
    },
  });
  await prisma.auditLog.create({
    data: { accion: "seed.admin_creado", entidad: "usuario", entidadId: String(usuario.id) },
  });
  console.log(`Seed: administrador creado (${usuario.email}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
