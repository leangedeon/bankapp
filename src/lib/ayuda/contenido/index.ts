import type { Categoria } from "../tipos";
import { ADMINISTRACION } from "./administracion";
import { CHEQUES } from "./cheques";
import { CONCILIACION } from "./conciliacion";
import { CONSULTAS } from "./consultas";
import { CONTROL } from "./control";
import { MOVIMIENTOS } from "./movimientos";
import { PRESTAMOS } from "./prestamos";
import { PRIMEROS_PASOS } from "./primeros-pasos";
import { PROBLEMAS } from "./problemas";

export const CATEGORIAS: Categoria[] = [
  PRIMEROS_PASOS,
  MOVIMIENTOS,
  CONTROL,
  CHEQUES,
  PRESTAMOS,
  CONCILIACION,
  CONSULTAS,
  ADMINISTRACION,
  PROBLEMAS,
];
