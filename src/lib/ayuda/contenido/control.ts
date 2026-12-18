import type { Categoria } from "../tipos";
import { consejo, dato, img, lista, ojo, p, pasos, sec, tabla } from "../tipos";

const PARA = "pendientes.validar" as const;
const PANTALLA = { href: "/pendientes", nombre: "Pendientes de control" };

export const CONTROL: Categoria = {
  id: "control",
  titulo: "Pendientes de control",
  descripcion: "Revisar, aprobar o rechazar lo que se cargó.",
  icono: "list-checks",
  articulos: [
    {
      slug: "aprobar-movimientos",
      titulo: "Aprobar movimientos",
      resumen: "Cómo dar el visto bueno a uno o a varios movimientos.",
      claves: "validar controlar autorizar visto bueno confirmar bandeja pendientes",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("pantalla", "La lista de pendientes", [
          p("En el menú, entrá a `Pendientes de control`. Cada recuadro es un movimiento que espera tu revisión."),
          img("pend-lista", "Pendientes de control", [
            "**Número y detalle**: tocalo para ver el movimiento completo.",
            "**Importe**: verde con + si entra plata, rojo con − si sale.",
            "**Fecha y cuenta** del banco.",
            "**Datos**: medio de pago, categoría, comprobante y quién lo cargó.",
            "**Aprobar**: está todo bien.",
            "**Rechazar**: hay un error.",
          ]),
        ]),
        sec("uno", "Aprobar uno", [
          pasos(
            "Buscá el comprobante del movimiento.",
            "Compará los datos. Guiate con [qué revisar antes de aprobar](que-revisar).",
            "Si todo coincide, tocá `Aprobar`. El movimiento desaparece de la lista y pasa a sumar en el saldo.",
          ),
        ]),
        sec("varios", "Aprobar varios juntos", [
          pasos(
            { x: "Marcá la casilla de cada movimiento que ya revisaste. Con `Seleccionar todos` los marcás todos.", img: { id: "pend-seleccion", alt: "Varios movimientos seleccionados", marcas: ["**Casillas**: marcan los movimientos elegidos.", "**Aprobar seleccionados**: aprueba todos los marcados de una vez."] } },
            "Tocá el botón verde `Aprobar … seleccionado(s)`.",
          ),
          ojo("Marcá solo lo que ya revisaste. Una vez aprobado, **no hay un botón para volver atrás**."),
        ]),
        sec("error", "Aprobé algo por error", [
          p("No se puede desaprobar. Avisale enseguida a un tesorero o al administrador y decile el **número de movimiento**: ellos pueden corregir los datos."),
        ]),
      ],
      ver: ["que-revisar", "rechazar-movimientos"],
    },
    {
      slug: "que-revisar",
      titulo: "Qué revisar antes de aprobar",
      resumen: "Una lista para comparar el movimiento con su comprobante.",
      claves: "controlar comparar comprobante verificar lista chequear errores comunes",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("lista", "Los seis puntos", [
          tabla(
            ["Dato", "Preguntate"],
            ["Importe", "¿Es exactamente el mismo, con los centavos? Cuidado con los números cambiados de lugar, como 845 y 854."],
            ["Tipo", "¿Entró o salió plata? Verde con + es ingreso; rojo con − es egreso."],
            ["Cuenta", "¿Es el banco, la empresa y la moneda correctos?"],
            ["Fecha", "¿Es el día del comprobante?"],
            ["Comprobante", "¿Coincide el número de orden de pago, o el cliente y el recibo?"],
            ["Cuenta contable", "¿La categoría tiene sentido para ese gasto o cobro?"],
          ),
        ]),
        sec("repetido", "¿Está repetido?", [
          p("Si ves dos movimientos con la misma fecha, importe y detalle, puede que se haya cargado dos veces. Preguntá antes de aprobar los dos."),
        ]),
        sec("duda", "Si tenés dudas", [
          p("No apruebes. Mirá en `Cargado por` quién lo cargó y consultale. Mientras tanto, el movimiento puede quedar pendiente sin problema."),
        ]),
        sec("detalle", "Ver el movimiento completo", [
          p("Tocá el número o el detalle para abrir la ficha. Ahí están todos los datos, el historial y los mismos botones para aprobar o rechazar."),
          img("pend-detalle", "Ficha de un movimiento pendiente", ["**Datos** del movimiento.", "**Historial**: quién hizo cada cosa y cuándo.", "**Control**: los botones para decidir."]),
        ]),
      ],
      ver: ["aprobar-movimientos", "rechazar-movimientos"],
    },
    {
      slug: "rechazar-movimientos",
      titulo: "Rechazar un movimiento",
      resumen: "Cómo devolver un movimiento que tiene un error.",
      claves: "rechazo devolver motivo error desaprobar",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("pasos", "Paso a paso", [
          pasos(
            "En el movimiento con el error, tocá `Rechazar`.",
            { x: "Escribí el motivo y tocá `Confirmar rechazo`.", img: { id: "pend-rechazar", alt: "Rechazo de un movimiento", marcas: ["**Motivo del rechazo**: es obligatorio.", "**Confirmar rechazo**: rechaza el movimiento.", "**Cancelar**: vuelve atrás sin hacer nada."] } },
          ),
        ]),
        sec("motivo", "Cómo escribir un buen motivo", [
          p("La otra persona tiene que entender qué corregir sin preguntarte."),
          tabla(
            ["Mal", "Bien"],
            ["Está mal", "El importe no coincide con la orden de pago: dice 845.000 y es 854.000"],
            ["Revisar", "Falta el número de recibo correcto"],
            ["No", "Está repetido: es igual al movimiento 293"],
          ),
        ]),
        sec("despues", "Qué pasa después", [
          lista(
            "El movimiento no suma al saldo.",
            "Quien lo cargó recibe un email con el motivo, si el correo está configurado.",
            "Cuando lo corrige y lo reenvía, vuelve a aparecer en tu lista para que lo revises de nuevo.",
          ),
          dato("Rechazar no borra nada. Ante un error claro, es mejor rechazar que aprobar con dudas."),
          consejo("Si rechazaste uno por equivocación, avisale a un tesorero: puede reenviarlo a control sin cambiarle nada."),
        ]),
      ],
      ver: ["que-revisar", "aprobar-movimientos"],
    },
  ],
};
