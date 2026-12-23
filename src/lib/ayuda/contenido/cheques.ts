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
      claves: "cartera recibidos emitidos vencimiento echeq vence fecha cliente empresa filtro 48 horas",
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
            "**Vistas**: recibidos, emitidos, el [saldo en cartera](saldo-en-cartera), los que ya pasaron por el banco y los rechazados.",
            "**Filtros**: por empresa, por cliente (de quién lo recibimos) y por fecha de pago.",
            "**Fecha de pago**: el día a partir del cual se puede cobrar. La lista va de la más próxima a la más lejana.",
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
          p("Un cheque se puede presentar hasta **30 días después** de su fecha de pago. El sistema avisa cuando faltan **48 horas o menos**, en amarillo, y cuando ya venció, en rojo."),
          consejo("Si un cheque figura vencido, primero fijate en el banco: muchas veces ya se cobró y solo falta [imputarlo](imputar-cheque)."),
        ]),
      ],
      ver: ["imputar-cheque", "saldo-en-cartera", "cheque-rechazado"],
    },
    {
      slug: "saldo-en-cartera",
      titulo: "Saber cuánto hay en cartera",
      resumen: "El total de cheques en cartera a una fecha, o entre dos fechas.",
      claves: "saldo cartera total cheques fecha entre fechas cobrar pagar proyectar",
      pantalla: { href: "/cheques?vista=saldo", nombre: "Saldo en cartera" },
      para: PARA,
      secciones: [
        sec("pasos", "Paso a paso", [
          pasos(
            "Entrá a `Cheques` y tocá `Saldo en cartera`.",
            { x: "Elegí qué querés consultar.", img: { id: "cheques-saldo", alt: "Saldo de cheques en cartera a una fecha", marcas: ["**Empresa, cliente y tipo**: para ver solo una parte.", "**Consultar saldo**: `A una fecha` o `Entre fechas de pago`.", "**Al día**: la fecha que te interesa.", "**Totales**: recibidos y emitidos, con el detalle por empresa."] } },
          ),
        ]),
        sec("que-muestra", "Qué muestra cada opción", [
          tabla(
            ["Opción", "Qué cheques suma"],
            ["A una fecha pasada", "Los que ese día ya habían entrado y todavía no se habían cobrado, pagado ni rechazado."],
            ["A una fecha futura", "Los que hoy están en cartera, menos los que se cobran o pagan hasta ese día."],
            ["Entre fechas de pago", "Los que hoy están en cartera y tienen fecha de pago dentro de ese período."],
          ),
          dato("Un cheque que ya pasó su fecha de pago y todavía no impactó en el banco sigue contando en cartera, porque no se sabe qué día va a entrar."),
        ]),
      ],
      ver: ["cheques-como-funcionan"],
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
            "El cheque deja de contar en los saldos y proyecciones, y pasa a `Cheques rechazados`, donde se hace su [seguimiento](seguimiento-rechazados).",
          ),
          ojo("No confundas las dos palabras: rechazar un **cheque** es avisar que el banco no lo pagó. Rechazar un **movimiento** es decir que se cargó mal."),
          dato("Al rechazar un cheque no se manda ningún email."),
        ]),
        sec("ver", "Ver los rechazados", [p("En `Cheques`, tocá la vista `Rechazados`. Podés filtrar por fecha y por tipo."), img("cheques-rechazados", "Vista de cheques rechazados")]),
        sec("deshacer", "Deshacer un rechazo", [p("En la vista `Rechazados`, tocá `Deshacer rechazo`. El cheque vuelve a cartera.")]),
        sec("conciliado", "Si no te deja rechazarlo", [p("Si el cheque ya está conciliado con un extracto, primero tenés que [deshacer esa conciliación](conciliar-lineas#deshacer).")]),
      ],
      ver: ["seguimiento-rechazados", "cheques-como-funcionan"],
    },
    {
      slug: "seguimiento-rechazados",
      titulo: "Seguimiento de cheques rechazados",
      resumen: "Anotar qué se hizo con cada cheque rechazado hasta cerrarlo.",
      claves: "nota de debito interna orden de pago proveedor cobro devolucion endoso notas historial cerrar reabrir",
      pantalla: { href: "/seguimiento-rechazados", nombre: "Cheques rechazados" },
      para: PARA,
      secciones: [
        sec("lista", "La lista", [
          p("En el menú, entrá a `Cheques rechazados`. Al abrirla se ven los que **todavía no se cerraron**."),
          img("seguimiento-lista", "Lista de cheques rechazados", [
            "**Seguimiento**: `Sin cerrar`, `Cerrados` o `Historial completo`.",
            "**Más filtros**: empresa, cliente, tipo, fecha de rechazo y buscador.",
            "**N° de cheque**: tocalo para abrir su seguimiento.",
          ]),
        ]),
        sec("ficha", "La ficha de cada cheque", [
          img("seguimiento-ficha", "Seguimiento de un cheque rechazado", [
            "**Datos del seguimiento**: nota de débito interna, pago al proveedor, orden de pago, cobro y devolución física o endoso. Completá los que tengas y tocá `Guardar seguimiento`.",
            "**A quién se lo entregamos** y cuándo, si el cheque se usó para pagar.",
            "**Notas**: escribí lo que pasó. Cada una queda con tu nombre, la fecha y la hora, y no se puede borrar.",
            "**Cerrar seguimiento**: cuando ya no queda nada por hacer.",
          ]),
          p("Más abajo están todos los datos del cheque y de su movimiento. Si en el sistema hay un pago hecho con ese mismo cheque, también aparece: cuándo se usó y a quién se le entregó."),
        ]),
        sec("cerrar", "Cerrar y reabrir", [
          p("Un seguimiento cerrado deja de aparecer en la lista de todos los días, pero no se pierde: está en `Cerrados` y en `Historial completo`. Para cambiarle algo, abrilo y tocá `Reabrir seguimiento`."),
        ]),
      ],
      ver: ["cheque-rechazado"],
    },
  ],
};
