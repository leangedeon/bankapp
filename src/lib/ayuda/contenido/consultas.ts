import type { Categoria } from "../tipos";
import { consejo, dato, img, lista, ojo, p, pasos, sec, tabla } from "../tipos";

const PARA = "movimientos.gestionar" as const;

export const CONSULTAS: Categoria = {
  id: "consultas",
  titulo: "Saldos y consultas",
  descripcion: "Cuánta plata hay, cuánta va a haber y en qué se fue.",
  icono: "chart-line",
  articulos: [
    {
      slug: "tablero",
      titulo: "Tablero de control",
      resumen: "Un vistazo a la situación de todas las empresas.",
      claves: "dashboard resumen saldos del dia posiciones plata necesaria sobrante faltante direccion",
      pantalla: { href: "/tablero", nombre: "Tablero de control" },
      para: "tablero.ver",
      secciones: [
        sec("arriba", "Saldos y cheques", [
          img("tablero", "Tablero de control", [
            "**Pendientes**: movimientos sin controlar en todo el sistema.",
            "**Saldos del día**: la plata que hay hoy en el banco, por empresa.",
            "**Cheques en cartera**: los que todavía no pasaron por el banco.",
          ]),
        ]),
        sec("posiciones", "Posiciones: ¿alcanza la plata?", [
          p("Responde una pregunta: si pagamos todo lo comprometido hasta una fecha, **¿alcanza con lo que hay?**"),
          img("tablero-posiciones", "Posiciones a una fecha", [
            "**Fecha**: hasta cuándo mirar. Empieza en el 31 de diciembre.",
            "**Egresos comprometidos**: todo lo que falta pagar hasta esa fecha.",
            "**Sobrante o faltante**: en verde si alcanza, en rojo si no.",
          ]),
          lista(
            "**Solo con el saldo de hoy**: sin contar lo que falta cobrar.",
            "**Si entran los ingresos esperados**: contando también los cobros previstos.",
          ),
          consejo("Si la primera cuenta da faltante y la segunda sobrante, vas a depender de que los clientes paguen a tiempo."),
        ]),
      ],
      ver: ["saldo-proyectado"],
    },
    {
      slug: "saldo-proyectado",
      titulo: "Saldo proyectado",
      resumen: "Cuánta plata va a haber en una cuenta en una fecha futura.",
      claves: "futuro prevision flujo de caja cashflow cuanto va a haber estimar",
      pantalla: { href: "/consultas/saldo-proyectado", nombre: "Saldo proyectado" },
      para: PARA,
      secciones: [
        sec("pantalla", "Cómo leerlo", [
          img("saldo-proyectado", "Saldo proyectado de todas las cuentas", [
            "**Fecha**: el día que querés consultar.",
            "**Saldo real hoy**: lo que hay ahora en el banco.",
            "**Lo que falta pasar**: movimientos futuros, cheques, cuotas y pendientes.",
            "**Proyectado**: lo que debería haber ese día.",
            "**Cuenta**: tocala para ver el detalle.",
          ]),
          dato("La cuenta es simple: saldo de hoy, más lo que falta cobrar, menos lo que falta pagar."),
        ]),
        sec("detalle", "Ver de dónde sale el número", [
          p("Tocá el nombre de una cuenta. Abajo aparece cada cosa que falta pasar por el banco, en orden, con el saldo que va quedando."),
          img("saldo-proyectado-detalle", "Detalle del saldo proyectado de una cuenta"),
          consejo("Mirá la última columna: si en algún renglón el saldo se pone en rojo, ese día podría faltar plata."),
        ]),
        sec("pasada", "Consultar una fecha pasada", [p("Si elegís un día que ya pasó, muestra el saldo real que había ese día.")]),
      ],
      ver: ["evolucion-saldos"],
    },
    {
      slug: "consulta-cuenta-contable",
      titulo: "Cuánto se gastó o cobró por categoría",
      resumen: "Totales por cuenta contable entre dos fechas.",
      claves: "cuenta contable gastos por rubro categoria informe reporte ingresos egresos neto periodo",
      pantalla: { href: "/consultas/cuenta-contable", nombre: "Por cuenta contable" },
      para: PARA,
      secciones: [
        sec("resumen", "El resumen", [
          pasos(
            "En el menú, entrá a `Por cuenta contable`.",
            "Elegí las fechas `Desde` y `Hasta`. Al entrar, muestra lo que va del mes.",
            { x: "Leé los resultados.", img: { id: "cuenta-contable", alt: "Consulta por cuenta contable", marcas: ["**Filtros**: categoría, fechas, empresa y si incluye los pendientes.", "**Totales** por moneda.", "**Categorías**: tocá una para ver sus movimientos."] } },
          ),
          dato("Por defecto cuenta solo lo **aprobado**. Para sumar lo que falta controlar, elegí `Aprobados + pendientes`."),
        ]),
        sec("detalle", "El detalle de una categoría", [p("Al tocar una categoría ves la lista de movimientos que la forman. Para volver, tocá `← Volver al resumen`."), img("cuenta-contable-detalle", "Movimientos de una cuenta contable")]),
      ],
      ver: ["cuentas-contables", "buscar-movimientos"],
    },
    {
      slug: "evolucion-saldos",
      titulo: "Evolución de saldos",
      resumen: "Un gráfico de barras con el saldo, hasta hoy y hacia adelante.",
      claves: "grafico historico barras tiempo comparar meses futuro proyeccion compromisos cuotas",
      pantalla: { href: "/consultas/evolucion", nombre: "Evolución de saldos" },
      para: PARA,
      secciones: [
        sec("pantalla", "Cómo leerlo", [
          img("evolucion", "Evolución de saldos", [
            "**Filtros**: fechas, empresas y cuentas. En empresas y cuentas, tocá `Aplicar` para confirmar.",
            "**Rápido**: atajos para ver los últimos días o los próximos, hasta 2 años adelante.",
            "**Gráfico**: cada color es una cuenta y cada barra, su saldo al cierre del día, la semana, el mes o el trimestre (según el rango elegido). Más alta, más plata. Pasá el mouse para ver los importes.",
            "**Ver datos de cada día en tabla**: el saldo día por día, en una lista.",
          ]),
        ]),
        sec("ver-por", "Ver por cuenta, empresa o total", [
          tabla(["Ver por", "Muestra"], ["Cuenta", "Una barra por cada cuenta del banco."], ["Sociedad", "Una barra por empresa, sumando sus cuentas."], ["Total", "Una sola barra con todo junto."]),
          ojo("Pesos y dólares van siempre en gráficos separados: no se suman."),
        ]),
        sec("futuro", "Ver el futuro", [
          p("Hasta hoy, las barras son llenas y muestran el saldo real. Después de hoy son más claras, con borde, y muestran el saldo proyectado: suma las cuotas de los compromisos, los cheques en cartera, los movimientos futuros y los pendientes de control."),
          dato("Lo que tiene fecha pasada y todavía no pasó por el banco se descuenta o suma mañana, el primer día proyectado."),
          consejo("Para ver qué compone el número de una fecha, usá [Saldo proyectado](saldo-proyectado)."),
        ]),
      ],
      ver: ["saldo-proyectado"],
    },
  ],
};
