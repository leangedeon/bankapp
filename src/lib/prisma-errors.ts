import { Prisma } from "@/generated/prisma/client";

/** true si el error es una violación de restricción única. */
export function esDuplicado(e: unknown) {
  return e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
}
