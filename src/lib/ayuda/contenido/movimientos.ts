import type { Categoria } from "../tipos";
import { consejo, dato, img, lista, ojo, p, pasos, sec, tabla } from "../tipos";

const PARA = "movimientos.gestionar" as const;

export const MOVIMIENTOS: Categoria = {
  id: "movimientos",
  titulo: "Movimientos",
  descripcion: "Anotar, buscar y corregir ingresos y egresos.",
  icono: "arrow-left-right",
  articulos: [
    {
      slug: "cargar-movimiento",
      titulo: "Cargar un ingreso o un egreso",
      resumen: "Cómo anotar plata que entró o que salió, campo por campo.",
      claves: "nuevo movimiento crear agregar registrar anotar pago cobro transferencia factura",
      pantalla: { href: "/movimientos/nuevo", nombre: "Nuevo movimiento" },
      para: PARA,
      secciones: [
        sec("antes", "Qué necesitás tener a mano", [
          lista(
            "El comprobante: transferencia, recibo, cheque u orden de pago.",
            "La **cuenta del banco** por la que pasó la plata.",
            "La **cuenta contable**, es decir, la categoría. Si no sabés cuál va, preguntale a quien lleva la contabilidad.",
          ),
          ojo("Si es la cuota de un préstamo o leasing que ya está en el sistema, no la cargues acá: usá [Registrar el pago de una cuota](pagar-cuota). Si no, el gasto se cuenta dos veces."),
        ]),
        sec("pasos", "Paso a paso", [
          pasos(
            "En el menú, entrá a `Movimientos` y tocá `Nuevo movimiento`, arriba a la derecha.",
            {
              x: "Completá el formulario.",
              img: {
                id: "mov-nuevo",
                alt: "Formulario de nuevo movimiento, con un pago de ejemplo",
                marcas: [
                  "**Tipo**: `Ingreso` si entró plata, `Egreso` si salió.",
                  "**Cuenta**: la cuenta del banco. Fijate bien en la moneda, al final del nombre.",
                  "**Cuenta contable**: la categoría del gasto o del cobro.",
                  "**Fecha**: el día en que se movió la plata. Al lado aparece el día de la semana, para que puedas comprobarlo.",
                  "**Importe**: la cantidad, sin el signo $. Siempre en positivo, aunque sea un egreso.",
                  "**Detalle**: una descripción corta y clara. Por ejemplo: `Pago Transportes Luján - fletes diciembre`.",
                  "**Medio de pago**: cómo se pagó. Según lo que elijas, cambian los datos que se piden.",
                  "**Comprobante**: el número de orden de pago. Si es un ingreso, el [cliente](medios-de-pago#cliente) y el recibo.",
                  "**Observaciones**: cualquier aclaración. Es opcional.",
                ],
              },
            },
            "Revisá todo una vez más.",
            "Tocá `Guardar`. Si tenés varios para cargar, tocá `Guardar y cargar otro`: guarda este y deja listo el formulario para el siguiente, con la misma cuenta y fecha.",
            { x: "Listo. El movimiento queda **pendiente de control** hasta que alguien lo apruebe.", img: { id: "mov-guardado", alt: "Aviso de que el movimiento se guardó" } },
          ),
        ]),
        sec("importe", "Cómo escribir el importe", [
          tabla(
            ["Si escribís", "El sistema entiende"],
            ["1.234,56", "Mil doscientos treinta y cuatro con 56 centavos"],
            ["1234,56", "Lo mismo"],
            ["2.500", "Dos mil quinientos"],
            ["2500", "Dos mil quinientos"],
          ),
          consejo("Usá **coma** para los centavos, como en Argentina."),
        ]),
        sec("error", "Si aparece algo en rojo", [
          p("Significa que falta un dato o está mal escrito. Leé el texto rojo debajo del campo, corregilo y volvé a tocar `Guardar`. Lo que ya habías escrito no se pierde."),
          img("mov-error", "Ejemplo de un campo obligatorio sin completar"),
        ]),
      ],
      ver: ["medios-de-pago", "buscar-movimientos", "corregir-rechazado"],
    },
    {
      slug: "medios-de-pago",
      titulo: "Medios de pago y comprobantes",
      resumen: "Qué medio elegir y qué datos pide cada uno.",
      claves: "efectivo cheque echeq transferencia debito automatico gasto bancario comision recibo orden de pago cliente",
      para: PARA,
      secciones: [
        sec("cual", "Cuál elegir", [
          tabla(
            ["Medio", "Cuándo se usa", "Datos que pide"],
            ["Transferencia", "Se envió o recibió plata de una cuenta a otra.", "Comprobante"],
            ["Efectivo", "Se depositó o retiró dinero en billetes.", "Comprobante"],
            ["Cheque", "Se pagó o cobró con cheque, en papel o electrónico.", "Comprobante, tipo, número y fecha de pago del cheque"],
            ["Débito automático", "El banco descontó solo un servicio o una cuota.", "Ninguno más"],
            ["Gasto bancario", "Comisiones e impuestos que cobra el banco.", "Ninguno más"],
          ),
        ]),
        sec("comprobante", "Qué comprobante pide", [
          lista("**Si es un egreso**: el número de **orden de pago**.", "**Si es un ingreso**: el **cliente** y el número de **recibo**. El recibo se puede dejar para después."),
        ]),
        sec("cliente", "Elegir o crear el cliente", [
          pasos(
            "En `Cliente`, empezá a escribir el nombre. No importan los acentos ni las mayúsculas.",
            { x: "Si aparece en la lista, elegilo. Si no existe, tocá `Crear`: queda guardado para la próxima vez.", img: { id: "mov-cliente", alt: "Buscador de clientes", marcas: ["**Cliente**: escribí una parte del nombre.", "**Crear**: aparece solo si no hay uno igual."] } },
          ),
          ojo("Antes de crear uno, fijate si ya está en la lista con otro nombre parecido."),
        ]),
        sec("recibo", "Si todavía no tenés el recibo", [
          p("Guardá el ingreso sin el número. Después lo podés completar de dos maneras:"),
          lista(
            "**Al conciliar**: junto al botón `Vincular` hay un lugar para escribirlo.",
            "**Más adelante**: abrí el movimiento y completalo en `Editar`, o usá `Cargar recibo` en las líneas ya conciliadas del extracto.",
          ),
          consejo("Para ver los que faltan, en `Movimientos` marcá `Ingresos sin N° de recibo`."),
        ]),
        sec("cheque", "Cargar un cheque", [
          p("Al elegir `Cheque` aparecen más campos:"),
          img("mov-cheque", "Datos que se piden para un cheque", [
            "**Tipo de cheque**: `Físico` si es de papel, `Electrónico (eCheq)` si es digital.",
            "**N° de cheque**: el número impreso en el cheque.",
            "**Fecha de pago**: el día a partir del cual se puede cobrar. No es el día en que lo recibiste.",
          ]),
          dato("El cheque queda **en cartera** hasta que el banco lo pague o lo acredite. Seguí con [cómo funcionan los cheques](cheques-como-funcionan)."),
        ]),
      ],
      ver: ["cargar-movimiento", "cheques-como-funcionan"],
    },
    {
      slug: "buscar-movimientos",
      titulo: "Buscar un movimiento",
      resumen: "Cómo encontrar un movimiento entre todos los cargados.",
      claves: "encontrar filtrar lista maestro consultar listado totales",
      pantalla: { href: "/movimientos", nombre: "Movimientos" },
      para: PARA,
      secciones: [
        sec("pantalla", "La lista de movimientos", [
          img("mov-lista", "Lista de movimientos con sus filtros", [
            "**Filtros**: elegí cuenta, tipo, estado, medio, categoría o fechas. Se aplican solos.",
            "**Buscar**: escribí parte del detalle, o un número de cheque, recibo, orden de pago, cliente o movimiento.",
            "**Limpiar filtros**: vuelve a mostrar todo.",
            "**Totales**: ingresos, egresos y diferencia de lo que estás viendo. No cuenta los rechazados.",
            "**Detalle**: tocalo para abrir el movimiento completo.",
            "**Estado**: si está aprobado, pendiente o rechazado.",
          ]),
        ]),
        sec("ejemplos", "Ejemplos", [
          tabla(
            ["Quiero ver…", "Qué hacer"],
            ["Los pagos a un proveedor", "Escribí su nombre en `Buscar`."],
            ["Los cobros de este mes", "En `Tipo` elegí Ingresos y en `Desde` poné el primer día del mes."],
            ["Lo que falta aprobar", "En `Estado` elegí Pendientes."],
            ["Un cheque por su número", "Escribí el número en `Buscar`."],
            ["Los cobros a los que les falta el recibo", "Marcá `Ingresos sin N° de recibo`."],
          ),
          consejo("Podés combinar varios filtros a la vez. Si no aparece nada, quitá alguno."),
        ]),
      ],
      ver: ["ver-editar-movimiento"],
    },
    {
      slug: "ver-editar-movimiento",
      titulo: "Ver, corregir e historial de un movimiento",
      resumen: "Qué muestra la ficha de un movimiento y cómo cambiar un dato.",
      claves: "editar modificar cambiar corregir ficha historial borrar eliminar anular error quien",
      para: PARA,
      secciones: [
        sec("ficha", "La ficha del movimiento", [
          p("Se abre al tocar un movimiento en cualquier lista."),
          img("mov-ficha", "Ficha de un movimiento", [
            "**Número y estado** del movimiento.",
            "**Datos**: todo lo que se cargó, quién lo hizo y quién lo controló.",
            "**Historial de cambios**: cada modificación, con su autor, la fecha, el valor anterior y el nuevo.",
            "**Editar**: el formulario para corregir.",
          ]),
        ]),
        sec("corregir", "Corregir un dato", [
          pasos("Abrí el movimiento.", "Bajá hasta `Editar` y cambiá lo que esté mal.", "Tocá `Guardar cambios`."),
          lista(
            "Si estaba **aprobado**, sigue aprobado. El cambio queda en el historial.",
            "El **detalle original** y la **fecha de pago original** de un cheque se conservan siempre, aunque los cambies.",
          ),
          ojo("Cambiar el importe de un movimiento aprobado cambia el saldo de la cuenta en el acto. Hacelo solo si tenés el comprobante a la vista."),
          ojo("Si aparece un **cartel rojo**, el movimiento está en un período que ya se concilió y se cerró. Leelo antes de seguir: [qué es la fecha de cierre](fecha-de-cierre)."),
        ]),
        sec("borrar", "¿Se puede borrar un movimiento?", [
          p("No. Los movimientos no se borran, para que siempre quede registro de lo que pasó."),
          lista(
            "Si está **pendiente**, rechazalo en [Pendientes de control](rechazar-movimientos) con el motivo `Cargado por error`. No va a sumar al saldo.",
            "Si ya está **aprobado**, corregí los datos. Si directamente no debería existir, consultá con quien lleva la contabilidad cómo compensarlo.",
          ),
        ]),
      ],
      ver: ["buscar-movimientos", "corregir-rechazado"],
    },
    {
      slug: "corregir-rechazado",
      titulo: "Corregir un movimiento rechazado",
      resumen: "Qué hacer cuando alguien rechaza algo que cargaste.",
      claves: "rechazo reenviar control motivo devolver",
      pantalla: { href: "/movimientos?estado=RECHAZADO", nombre: "los rechazados" },
      para: PARA,
      secciones: [
        sec("que-pasa", "Por qué pasa", [
          p("Quien controla encontró un error. El movimiento no se pierde: queda guardado, sin sumar al saldo, hasta que lo corrijas. Lo vas a ver avisado en [Inicio](inicio), con el motivo en su ficha."),
        ]),
        sec("pasos", "Paso a paso", [
          pasos(
            "Abrí el movimiento desde el aviso de [Inicio](inicio). También podés ir a `Movimientos` y elegir Rechazados en `Estado`.",
            {
              x: "Leé el motivo.",
              img: {
                id: "mov-rechazado",
                alt: "Movimiento rechazado",
                marcas: [
                  "**Motivo**: qué encontró mal la persona que lo revisó.",
                  "**Reenviar a control**: lo manda de nuevo a revisión. Usalo recién después de corregir.",
                ],
              },
            },
            "Bajá hasta `Editar`, corregí el dato y tocá `Guardar cambios`.",
            "Volvé arriba y tocá `Reenviar a control`.",
          ),
          ojo("Guardar los cambios **no** lo reenvía solo. Si no tocás `Reenviar a control`, sigue rechazado."),
        ]),
      ],
      ver: ["ver-editar-movimiento"],
    },
  ],
};
