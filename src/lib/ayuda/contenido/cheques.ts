import type { Categoria } from "../tipos";
import { consejo, dato, img, lista, ojo, p, pasos, sec, tabla } from "../tipos";

const PARA = "movimientos.gestionar" as const;
const PANTALLA = { href: "/cheques", nombre: "Cheques" };

export const CHEQUES: Categoria = {
  id: "cheques",
  titulo: "Cheques",
  descripcion: "Seguir los cheques hasta que se cobran o se pagan.",
  icono: "receipt",
  articulos: [
    {
      slug: "cheques-como-funcionan",
      titulo: "Cómo funcionan los cheques",
      resumen: "Desde que se carga un cheque hasta que pasa por el banco.",
      claves: "cartera recibidos emitidos vencimiento echeq vence fecha",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("idea", "La idea", [
          p("Un cheque es una promesa de pago: la plata no se mueve cuando lo entregás, sino cuando el banco lo procesa. Por eso el sistema lo guarda **en cartera** hasta que eso ocurre."),
          lista(
            "**Recibidos**: cheques que nos dieron. Van a entrar a la cuenta.",
            "**Emitidos**: cheques que entregamos. Van a salir de la cuenta.",
          ),
          dato("Los cheques no se cargan en esta pantalla. Se cargan como un movimiento, eligiendo `Cheque` como [medio de pago](medios-de-pago#cheque)."),
        ]),
        sec("pantalla", "La pantalla", [
          img("cheques-lista", "Cartera de cheques", [
            "**Resumen por empresa**: cuántos cheques hay y por cuánto. Tocá un recuadro para ver solo esa empresa.",
            "**Vistas**: recibidos, emitidos, los que ya pasaron por el banco y los rechazados.",
            "**Fecha de pago**: el día a partir del cual se puede cobrar.",
            "**Vence**: el último día para presentarlo en el banco, y cuánto falta.",
            "**Acciones**: lo que podés hacer con ese cheque.",
          ]),
        ]),
        sec("estados", "Los estados", [
          tabla(
            ["Estado", "Qué significa", "¿Cuenta en el saldo real?"],
            ["En cartera", "El banco todavía no lo procesó.", "No. Sí cuenta en el saldo proyectado."],
            ["Imputado", "Ya pasó por el banco.", "Sí"],
            ["Rechazado", "El banco no lo pagó.", "No"],
          ),
        ]),
        sec("vencimiento", "Cuándo vence", [
          p("Un cheque se puede presentar hasta **30 días después** de su fecha de pago. El sistema avisa cuando faltan 7 días o menos, en amarillo, y cuando ya venció, en rojo."),
          consejo("Si un cheque figura vencido, primero fijate en el banco: muchas veces ya se cobró y solo falta [imputarlo](imputar-cheque)."),
        ]),
      ],
      ver: ["imputar-cheque", "reprogramar-cheque", "cheque-rechazado"],
    },
    {
      slug: "imputar-cheque",
      titulo: "Marcar un cheque como cobrado o pagado (imputar)",
      resumen: "Avisarle al sistema que el banco ya procesó el cheque.",
      claves: "imputar acreditado debitado cobrado pagado depositado deshacer volver a cartera",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("cuando", "Cuándo se hace", [p("Cuando ves el cheque en el resumen o en la página del banco: ya se acreditó (si es recibido) o ya se descontó (si es emitido).")]),
        sec("pasos", "Paso a paso", [
          pasos(
            "Entrá a `Cheques` y elegí `Recibidos en cartera` o `Emitidos pendientes`.",
            "Buscá el cheque por su número.",
            { x: "Poné la fecha en que figura **en el banco** y tocá `Imputar`.", img: { id: "cheque-acciones", alt: "Acciones de un cheque en cartera", marcas: ["**Fecha**: el día en que el banco lo procesó.", "**Motivo**: solo se usa para reprogramar.", "**Imputar**: ya pasó por el banco.", "**Reprogramar**: se va a presentar otro día.", "**Rechazar**: el banco no lo pagó."] } },
            "El cheque pasa a la vista `Imputados` y empieza a contar en el saldo.",
          ),
          ojo("La fecha no puede ser anterior a la fecha de pago del cheque."),
          dato("Si [conciliás el extracto](conciliar-lineas), el cheque se imputa solo al unirlo con la línea del banco. No hace falta hacerlo dos veces."),
        ]),
        sec("deshacer", "Deshacerlo", [p("Entrá a la vista `Imputados`, buscá el cheque y tocá `Volver a cartera`.")]),
      ],
      ver: ["cheques-como-funcionan", "conciliar-lineas"],
    },
    {
      slug: "reprogramar-cheque",
      titulo: "Cambiar la fecha prevista de un cheque (reprogramar)",
      resumen: "Para cuando el cheque se va a cobrar o pagar más adelante.",
      claves: "reprogramar postergar cambiar fecha demorar",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("pasos", "Paso a paso", [
          pasos(
            "Buscá el cheque en `Cheques`.",
            "Cambiá la fecha por el nuevo día previsto.",
            "Si querés, escribí el motivo. Queda en el historial.",
            "Tocá `Reprogramar`.",
          ),
          lista(
            "El cheque sigue en cartera. Solo cambia el día en que se espera el movimiento.",
            "La fecha original no se pierde: se muestra debajo, como `orig.`.",
            "El **vencimiento no cambia**: siempre se calcula con la fecha original.",
          ),
        ]),
      ],
      ver: ["imputar-cheque"],
    },
    {
      slug: "cheque-rechazado",
      titulo: "Registrar un cheque rechazado por el banco",
      resumen: "Qué hacer si un cheque vuelve sin fondos o con otro problema.",
      claves: "rebotado sin fondos devuelto rechazo banco deshacer",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("pasos", "Paso a paso", [
          pasos(
            "Buscá el cheque y tocá `Rechazar`.",
            { x: "Completá la fecha y el motivo, y tocá `Confirmar rechazo`.", img: { id: "cheque-rechazar", alt: "Rechazo de un cheque", marcas: ["**Fecha del rechazo**: el día que informó el banco.", "**Motivo**: elegí uno de la lista o escribí otro.", "**Confirmar rechazo**"] } },
            "El cheque deja de contar en los saldos y proyecciones, y pasa a la vista `Rechazados`.",
          ),
          ojo("No confundas las dos palabras: rechazar un **cheque** es avisar que el banco no lo pagó. Rechazar un **movimiento** es decir que se cargó mal."),
        ]),
        sec("ver", "Ver los rechazados", [p("En `Cheques`, tocá la vista `Rechazados`. Podés filtrar por fecha y por tipo."), img("cheques-rechazados", "Vista de cheques rechazados")]),
        sec("deshacer", "Deshacer un rechazo", [p("En la vista `Rechazados`, tocá `Deshacer rechazo`. El cheque vuelve a cartera.")]),
        sec("conciliado", "Si no te deja rechazarlo", [p("Si el cheque ya está conciliado con un extracto, primero tenés que [deshacer esa conciliación](conciliar-lineas#deshacer).")]),
      ],
      ver: ["cheques-como-funcionan"],
    },
  ],
};
