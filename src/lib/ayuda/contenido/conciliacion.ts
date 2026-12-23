import type { Categoria } from "../tipos";
import { consejo, dato, img, lista, ojo, p, pasos, sec, tabla } from "../tipos";

const PARA = "movimientos.gestionar" as const;
const PANTALLA = { href: "/conciliacion", nombre: "Conciliación" };

export const CONCILIACION: Categoria = {
  id: "conciliacion",
  titulo: "Conciliación bancaria",
  descripcion: "Comparar el sistema con el resumen del banco.",
  icono: "file-check",
  articulos: [
    {
      slug: "conciliacion-como-funciona",
      titulo: "Qué es conciliar y cómo se hace",
      resumen: "La idea general, antes de empezar.",
      claves: "extracto resumen banco comparar cruzar homebanking",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("idea", "La idea", [
          p("**Conciliar** es comparar dos listas: lo que dice el banco y lo que dice el sistema. Si coinciden, los saldos son confiables. Si no, falta cargar algo o hay un error."),
          p("La lista del banco se llama **extracto** o resumen de cuenta. El sistema lee el PDF y te ayuda a unir cada línea con su movimiento."),
        ]),
        sec("etapas", "Las tres etapas", [
          pasos(
            "[Importar](importar-extracto): subís el PDF del banco.",
            "[Revisar y confirmar](revisar-extracto): comprobás que el sistema lo haya leído bien.",
            "[Conciliar](conciliar-lineas): unís cada línea del banco con un movimiento.",
          ),
          dato("El PDF se lee en el servidor de la empresa. No se envía a ningún servicio de afuera."),
        ]),
        sec("lista", "La lista de extractos", [
          img("conc-lista", "Extractos importados", [
            "**Importar extracto**: para subir uno nuevo.",
            "**Cuenta**: tocala para abrir el extracto.",
            "**Saldos**: `Cierran` si las cuentas dan bien.",
            "**Conciliación**: cuántas líneas están resueltas.",
            "**Empresa**: para ver solo los extractos de una.",
          ]),
        ]),
      ],
      ver: ["importar-extracto"],
    },
    {
      slug: "importar-extracto",
      titulo: "Importar el extracto del banco",
      resumen: "Cómo subir el PDF del resumen de cuenta.",
      claves: "subir cargar pdf archivo resumen santander homebanking adjuntar",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("pasos", "Paso a paso", [
          pasos(
            "Entrá a la página del banco y descargá el **resumen de cuenta en PDF**. Fijate en qué carpeta queda; casi siempre es `Descargas`.",
            "En el menú, entrá a `Conciliación`.",
            { x: "Elegí el archivo y tocá `Importar`.", img: { id: "conc-importar", alt: "Importar un extracto", marcas: ["**Archivo PDF**: tocá el botón para buscar el archivo en tu computadora. Según el navegador, dice `Elegir archivo`, `Examinar` o `Choose File`.", "**Cuenta**: dejalo en automático. El sistema la reconoce por el CBU o el número.", "**Importar**: lee el archivo. Puede tardar unos segundos."] } },
            "Se abre el extracto para que lo [revises](revisar-extracto).",
          ),
          ojo("Por ahora solo se admiten resúmenes de cuenta de **Santander**."),
          dato("Si el PDF tiene pesos y dólares, se crean dos extractos: uno por moneda."),
        ]),
        sec("errores", "Si da un error", [
          tabla(
            ["Mensaje", "Qué hacer"],
            ["El PDF no tiene texto (¿es un escaneo?)", "Es una foto o un papel escaneado. Descargá el PDF original de la página del banco."],
            ["Formato de extracto no reconocido", "Es de otro banco o es otro tipo de documento. Tiene que ser el resumen de cuenta de Santander."],
            ["No se encontró una cuenta cargada…", "Elegí la cuenta a mano en `Cuenta` y volvé a importar."],
            ["Este PDF ya fue importado", "Ese archivo ya está en el sistema. Buscalo en la lista de abajo."],
            ["No tiene moneda … habilitada", "Pedile al administrador que habilite esa moneda en la cuenta."],
            ["El archivo supera los 15 MB", "El archivo es demasiado grande. Descargá un período más corto."],
          ),
        ]),
      ],
      ver: ["revisar-extracto"],
    },
    {
      slug: "revisar-extracto",
      titulo: "Revisar y confirmar un extracto",
      resumen: "Comprobar que el sistema leyó bien el PDF.",
      claves: "confirmar validacion saldos cierran corregir linea duplicada eliminar extracto",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("pantalla", "Qué mirar", [
          img("conc-revision", "Extracto en revisión", [
            "**Validación de saldos**: lo más importante. En verde significa que la lectura es correcta.",
            "**PDF original**: abre el archivo del banco, para comparar.",
            "**Confirmar líneas**: termina la revisión.",
            "**Líneas**: cada operación del banco. Vienen marcadas las que se van a confirmar.",
            "**Corregir**: para arreglar un dato mal leído.",
          ]),
        ]),
        sec("pasos", "Paso a paso", [
          pasos(
            "Mirá la **validación de saldos**.",
            "Si está en verde, tocá `Confirmar … línea(s)`. Listo.",
            "Si está en rojo, buscá la línea que dice `no cierra`, comparala con el PDF original, tocá `Corregir`, arreglá el dato y tocá `Guardar`.",
          ),
          ojo("Existe la opción `Confirmar aunque los saldos no cierren`. Usala solo si entendés por qué no cierran."),
        ]),
        sec("duplicadas", "Líneas duplicadas", [p("Si una línea ya estaba en otro extracto, aparece como `Duplicada` y sin marcar. Dejala así: las líneas que no confirmás quedan ignoradas.")]),
        sec("eliminar", "Importé el archivo equivocado", [p("Tocá `Eliminar extracto…` y confirmá. Se borran el extracto y sus líneas, pero ningún movimiento. Solo se puede si no tiene líneas conciliadas.")]),
      ],
      ver: ["conciliar-lineas"],
    },
    {
      slug: "conciliar-lineas",
      titulo: "Conciliar las líneas del extracto",
      resumen: "Unir cada línea del banco con su movimiento en el sistema.",
      claves: "vincular unir cruzar automatico ignorar crear movimiento lote comisiones impuestos deshacer falta",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("automatico", "Primero: dejá que el sistema ayude", [
          p("Abrí el extracto y tocá `Conciliar automáticamente`. El sistema une solo las líneas en las que no hay dudas: mismo importe y fecha cercana."),
          img("conc-lineas", "Extracto confirmado, con líneas por conciliar", [
            "**Conciliar automáticamente**",
            "**Vistas**: lo que falta, lo resuelto y lo que está en el sistema pero no en el banco.",
            "**Estado de la línea**: `OK` si encontró un movimiento que coincide; `A revisar` si tenés que decidir vos.",
            "**Movimiento sugerido**: si es el correcto, tocá `Vincular`.",
            "**Otras acciones** para cuando no hay sugerencia o no es la correcta.",
          ]),
        ]),
        sec("manual", "Después: resolvé el resto", [
          p("Por cada línea que queda, preguntate: **¿esto ya está cargado en el sistema?**"),
          tabla(
            ["Situación", "Qué tocar"],
            ["Sí, y es el que sugiere", "`Vincular`. Si es un ingreso sin recibo, podés escribir el número ahí mismo"],
            ["Sí, pero es otro", "`Vincular con #` y escribí el número del movimiento"],
            ["No está cargado", "`Crear movimiento`"],
            ["Es la cuota de un préstamo", "[`Pagar cuota`](cuota-desde-extracto)"],
            ["No corresponde registrarlo", "`Ignorar`, con el motivo"],
          ),
        ]),
        sec("crear", "Crear un movimiento desde una línea", [
          pasos(
            "En la línea, tocá `Crear movimiento`.",
            { x: "Elegí la cuenta contable y el medio de pago. La fecha, el importe y el detalle se toman del banco.", img: { id: "conc-crear", alt: "Crear un movimiento desde una línea del banco", marcas: ["**Cuenta contable**: la categoría.", "**Medio de pago**: si hace falta, también pide el comprobante.", "**Crear y conciliar**"] } },
            "Tocá `Crear y conciliar`. Queda unido a la línea y pendiente de control.",
          ),
          dato("Los cheques no se crean desde acá: cargalos en [Movimientos](cargar-movimiento)."),
        ]),
        sec("lote", "Resolver varias líneas juntas", [
          p("Es muy útil para las comisiones y los impuestos del banco, que suelen ser muchos."),
          pasos(
            "Marcá las casillas de las líneas.",
            { x: "Elegí qué hacer con todas a la vez.", img: { id: "conc-lote", alt: "Varias líneas seleccionadas", marcas: ["**Líneas marcadas**", "**Confirmar**: une las que tienen una coincidencia clara.", "**Crear movimientos**: crea uno por cada línea, con la misma cuenta contable.", "**Ignorar**: las descarta."] } },
          ),
        ]),
        sec("faltantes", "En el maestro y no en el extracto", [
          p("Esta vista muestra lo contrario: movimientos que están en el sistema pero que el banco no informó."),
          img("conc-faltantes", "Movimientos que no figuran en el extracto"),
          p("Puede ser que:"),
          lista("el banco lo procese unos días después, y aparezca en el próximo resumen;", "la fecha, la cuenta o el importe estén mal cargados;", "el pago nunca se haya hecho."),
        ]),
        sec("deshacer", "Deshacer", [
          lista(
            "**Una línea conciliada por error**: entrá a la vista `Conciliadas` y tocá `Deshacer`.",
            "**Una línea ignorada por error**: entrá a `Ignoradas` y tocá `Reactivar`.",
          ),
          ojo("En `Ignoradas` también hay un botón `Eliminar`. Una línea eliminada no vuelve a aparecer."),
        ]),
        sec("terminado", "¿Cuándo terminé?", [p("Cuando la vista `Pendientes` queda en cero."), consejo("Al conciliar, la fecha del movimiento pasa a ser la del banco. Es correcto: así los saldos coinciden con la realidad.")]),
      ],
      ver: ["cuota-desde-extracto", "imputar-cheque"],
    },
    {
      slug: "fecha-de-cierre",
      titulo: "La fecha de cierre y el cartel rojo",
      resumen: "Marcar hasta qué día la conciliación ya está controlada.",
      claves: "cerrar periodo mes bloqueo critico rojo aviso cartel advertencia confirmar modificar conciliado",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("que-es", "Qué es", [
          p("Es el día hasta el que la conciliación de una cuenta **ya se controló y está bien**. La fijan un administrador o un tesorero, cuenta por cuenta."),
        ]),
        sec("fijar", "Fijarla", [
          pasos(
            "En el menú, entrá a `Conciliación`.",
            { x: "En `Fecha de cierre`, marcá las cuentas, elegí el día y tocá `Guardar fecha`.", img: { id: "cierre-fijar", alt: "Fijar la fecha de cierre", marcas: ["**Cuentas**: marcá una, varias o todas.", "**Cerrar hasta el**: el último día controlado.", "**Guardar fecha**"] } },
          ),
          p("Para moverla, repetí los pasos con otro día. Para sacarla, marcá la cuenta y tocá `Quitar cierre`. Al sacarla o llevarla para atrás, el sistema también pide confirmación con el cartel rojo."),
        ]),
        sec("cartel", "El cartel rojo", [
          p("Si alguien quiere cambiar algo de esa fecha para atrás, el sistema lo frena con un cartel rojo:"),
          img("cierre-aviso", "Aviso de cambio en un período cerrado", [
            "**Qué se va a tocar**: la cuenta, hasta cuándo está cerrada y qué día afecta el cambio.",
            "**Casilla**: hay que marcarla para poder seguir.",
            "**Cancelar**: no cambia nada. Es lo mejor ante la duda.",
            "**Modificar igual**: hace el cambio y lo deja registrado a tu nombre en la auditoría.",
          ]),
          ojo("Si seguís, el saldo del sistema puede dejar de coincidir con el del banco en un período que ya estaba bien."),
          dato("Completar un número de recibo que estaba vacío no muestra el cartel: no cambia ningún saldo."),
        ]),
      ],
      ver: ["conciliar-lineas", "ver-editar-movimiento"],
    },
    {
      slug: "cuota-desde-extracto",
      titulo: "Pagar una cuota desde el extracto",
      resumen: "Cuando el banco descontó la cuota de un préstamo.",
      claves: "cuota prestamo leasing debito vincular desvincular",
      pantalla: PANTALLA,
      para: PARA,
      secciones: [
        sec("pasos", "Paso a paso", [
          p("Si una línea del banco se parece a una cuota sin pagar, el sistema la sugiere. Compara la cuenta, la fecha (hasta 15 días de diferencia) y el importe (hasta un 20 %)."),
          pasos(
            { x: "Comprobá que sea la cuota correcta y tocá `Pagar cuota`.", img: { id: "conc-cuota", alt: "Cuota sugerida en una línea del banco", marcas: ["**Cuota sugerida**: el préstamo, el número de cuota y la fecha.", "**Pagar cuota**"] } },
            "El sistema anota el pago con la fecha y el importe del banco, y lo une con la línea.",
          ),
        ]),
        sec("ya-cargada", "Si ya habías cargado el pago como movimiento", [
          p("Conciliá la línea con ese movimiento. Debajo va a aparecer la pregunta **¿Es el pago de una cuota?** Tocá `Vincular`, y la cuota queda pagada sin duplicar nada."),
          p("Si te equivocaste, tocá `Desvincular cuota`."),
        ]),
      ],
      ver: ["pagar-cuota", "conciliar-lineas"],
    },
  ],
};
