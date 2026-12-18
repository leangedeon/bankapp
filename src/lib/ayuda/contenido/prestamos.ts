import type { Categoria } from "../tipos";
import { consejo, dato, img, lista, ojo, p, pasos, sec, tabla } from "../tipos";

const PARA = "movimientos.gestionar" as const;
const PANTALLA = { href: "/compromisos", nombre: "Préstamos y leasing" };

export const PRESTAMOS: Categoria = {
  id: "prestamos",
  titulo: "Préstamos y leasing",
  descripcion: "Planes de cuotas: crearlos, pagarlos y ajustarlos.",
  icono: "calendar-clock",
  articulos: [
    {
      slug: "crear-prestamo",
      titulo: "Cargar un préstamo, leasing o pago en cuotas",
      resumen: "Cómo crear un plan de cuotas para que el sistema lo tenga en cuenta.",
      claves: "nuevo compromiso credito financiacion plan cuotas alquiler previsto",
      pantalla: { href: "/compromisos/nuevo", nombre: "Nuevo compromiso" },
      para: PARA,
      secciones: [
        sec("idea", "Para qué sirve", [
          p("Cuando la empresa tiene que pagar todos los meses una cuota, no hace falta cargar cada pago de antemano. Se carga el plan **una sola vez** y el sistema arma todas las cuotas."),
          lista("Te avisa cuando una cuota está vencida.", "Las descuenta del [saldo proyectado](saldo-proyectado).", "Te muestra cuánto pagaste y cuánto falta."),
          dato("El sistema le dice **compromiso** a cualquiera de estos planes. También sirve para cobros en cuotas y para un pago único previsto: cargalo como `Otro previsto` con 1 cuota."),
        ]),
        sec("pasos", "Paso a paso", [
          pasos(
            "En el menú, entrá a `Préstamos y leasing` y tocá `Nuevo compromiso`.",
            {
              x: "Completá el formulario.",
              img: {
                id: "prestamo-nuevo",
                alt: "Formulario de nuevo compromiso, con un ejemplo",
                marcas: [
                  "**Tipo**: préstamo, leasing u otro previsto.",
                  "**Sentido**: `Egreso (pagamos)` es lo más común. `Ingreso (cobramos)` si nos pagan a nosotros.",
                  "**Descripción**: un nombre para reconocerlo.",
                  "**Cuenta** del banco de donde sale la plata.",
                  "**Cuenta contable**: la categoría.",
                  "**Medio de pago** de las cuotas. Casi siempre, débito automático.",
                  "**Cantidad de cuotas**, **importe** de cada una y fecha de la **primera**.",
                  "**Vista previa**: así van a quedar las cuotas. Controlalas antes de crear.",
                ],
              },
            },
            "Tocá `Crear y generar cuotas`.",
          ),
          dato("Las cuotas son mensuales. Si la primera cae un día 31, en los meses más cortos se usa el último día del mes."),
          consejo("Si las cuotas no son todas iguales, creá el plan con un importe aproximado y después [ajustá cada una](ajustar-cuotas)."),
        ]),
      ],
      ver: ["pagar-cuota", "ajustar-cuotas"],
    },
    {
      slug: "pagar-cuota",
      titulo: "Registrar el pago de una cuota",
      resumen: "Cómo anotar que una cuota ya se pagó.",
      claves: "pagar abonar cuota vencida sin registrar cobro pago rechazado volver a proyectada",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("pantalla", "La pantalla del préstamo", [
          p("En `Préstamos y leasing`, tocá el nombre del préstamo."),
          img("prestamo-detalle", "Detalle de un préstamo", [
            "**Resumen**: cuánto se pagó y cuánto falta.",
            "**Cuotas**: una por renglón, con su fecha, importe y estado.",
            "**Ajustar**: cambia la fecha o el importe de una cuota.",
            "**Registrar pago**: anota que se pagó.",
            "**Actualizar importe**: cambia varias cuotas a la vez.",
          ]),
        ]),
        sec("pasos", "Paso a paso", [
          pasos(
            "Buscá la cuota y tocá `Registrar pago`.",
            { x: "Poné la fecha y el importe **reales**, los que figuran en el banco. Tocá `Confirmar`.", img: { id: "cuota-pagar", alt: "Registro del pago de una cuota", marcas: ["**Fecha** en que se pagó.", "**Importe** que se pagó.", "**Confirmar**"] } },
            "Listo. El sistema crea solo el movimiento, que queda pendiente de control.",
          ),
          ojo("No cargues además el pago en `Movimientos`: quedaría duplicado."),
          dato("También podés [pagar la cuota desde el extracto del banco](cuota-desde-extracto), sin escribir la fecha ni el importe."),
        ]),
        sec("estados", "Qué significa cada estado", [
          tabla(
            ["Estado", "Qué significa"],
            ["Proyectada", "Todavía no se pagó."],
            ["Vencida sin registrar", "Ya pasó la fecha y nadie anotó el pago."],
            ["Pagada (en control)", "Se anotó el pago y falta que lo aprueben."],
            ["Pagada", "Pagada y aprobada."],
            ["Pago rechazado", "Rechazaron el movimiento del pago."],
            ["Anulada", "No se va a pagar, porque se canceló el plan."],
          ),
        ]),
        sec("rechazado", "Si el pago fue rechazado", [
          p("Tenés dos caminos:"),
          lista(
            "Abrí el movimiento, tocando su número, [corregilo y reenvialo a control](corregir-rechazado).",
            "O tocá `Volver a proyectada` y registrá el pago de nuevo.",
          ),
        ]),
      ],
      ver: ["ajustar-cuotas", "cuota-desde-extracto"],
    },
    {
      slug: "ajustar-cuotas",
      titulo: "Cambiar la fecha o el importe de las cuotas",
      resumen: "Para cuando cambia la tasa, el importe o el vencimiento.",
      claves: "modificar editar tasa interes actualizar ajuste vencimiento",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("una", "Cambiar una sola cuota", [
          pasos("Abrí el préstamo y, en la cuota, tocá `Ajustar`.", "Cambiá la fecha o el importe.", "Tocá `Guardar`."),
          p("Los valores originales quedan a la vista, debajo de los nuevos, como `orig.`."),
        ]),
        sec("varias", "Cambiar el importe de varias cuotas", [
          p("Sirve cuando cambia la tasa y todas las cuotas que faltan pasan a valer otra cosa."),
          pasos(
            { x: "A la derecha del préstamo, buscá `Actualizar importe`.", img: { id: "prestamo-importe", alt: "Actualizar el importe de varias cuotas", marcas: ["**Desde la cuota N°**: la primera que cambia.", "**Nuevo importe** de cada cuota.", "**Actualizar cuotas**"] } },
            "Indicá desde qué cuota y el nuevo importe, y tocá `Actualizar cuotas`.",
          ),
          dato("Solo cambian las cuotas que no están pagadas."),
        ]),
        sec("datos", "Cambiar la descripción u otros datos", [p("En el recuadro `Datos` podés cambiar la descripción, la cuenta contable, el medio de pago y las observaciones. Después tocá `Guardar datos`.")]),
      ],
      ver: ["pagar-cuota", "cancelar-prestamo"],
    },
    {
      slug: "cancelar-prestamo",
      titulo: "Cancelar un préstamo antes de tiempo",
      resumen: "Qué hacer cuando ya no se van a pagar las cuotas que faltan.",
      claves: "precancelar precancelacion anular baja terminar dar de baja",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("pasos", "Paso a paso", [
          pasos(
            "Si hiciste un pago final para cancelarlo, cargalo primero como un [movimiento](cargar-movimiento).",
            "Abrí el préstamo, bajá hasta `Cancelación` y tocá `Cancelar compromiso…`.",
            { x: "Escribí el motivo, marcá la casilla y tocá `Confirmar cancelación`.", img: { id: "prestamo-cancelar", alt: "Cancelación de un préstamo", marcas: ["**Motivo**, obligatorio.", "**Casilla**: confirma que entendés lo que va a pasar.", "**Confirmar cancelación**: aparece al marcar la casilla."] } },
          ),
          ojo("Las cuotas sin pagar quedan anuladas y **no se pueden recuperar**. Si te equivocaste, vas a tener que crear el préstamo de nuevo."),
          p("Las cuotas ya pagadas no se tocan."),
        ]),
      ],
      ver: ["ajustar-cuotas"],
    },
  ],
};
