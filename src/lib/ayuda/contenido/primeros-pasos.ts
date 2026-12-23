import type { Categoria } from "../tipos";
import { consejo, dato, img, lista, ojo, p, pasos, sec, tabla } from "../tipos";

export const PRIMEROS_PASOS: Categoria = {
  id: "primeros-pasos",
  titulo: "Primeros pasos",
  descripcion: "Si es tu primera vez, empezá por acá.",
  icono: "rocket",
  articulos: [
    {
      slug: "que-es",
      titulo: "Qué es BankApp y para qué sirve",
      resumen: "La idea general del sistema, explicada desde cero.",
      claves: "introduccion empezar principiante explicacion general sistema como funciona",
      secciones: [
        sec("idea", "La idea en pocas palabras", [
          p("BankApp es un cuaderno digital donde la empresa anota toda la plata que **entra** y que **sale** de sus cuentas del banco."),
          p("Cada anotación se llama **movimiento**. Si entra plata es un **ingreso**; si sale plata es un **egreso**."),
          dato("BankApp **no mueve plata**. No hace transferencias ni pagos: solo registra lo que pasó, o va a pasar, en el banco. Nada de lo que toques acá le saca dinero a una cuenta."),
        ]),
        sec("camino", "El camino de un movimiento", [
          p("Para evitar errores, un movimiento nuevo no cuenta enseguida. Primero alguien lo revisa:"),
          pasos(
            "**Se carga.** Una persona anota el movimiento. Queda en estado `Pendiente`.",
            "**Se controla.** Otra mirada lo compara con el comprobante.",
            "**Se aprueba o se rechaza.** Si está bien pasa a `Aprobado` y suma al saldo. Si tiene un error pasa a `Rechazado`, con el motivo escrito, y no suma.",
          ),
          tabla(
            ["Estado", "Color", "Qué significa"],
            ["Pendiente", "Amarillo", "Está cargado, pero nadie lo revisó todavía."],
            ["Aprobado", "Verde", "Está revisado y es correcto. Cuenta en los saldos."],
            ["Rechazado", "Rojo", "Tiene un error. Hay que corregirlo. No cuenta en los saldos."],
          ),
        ]),
        sec("colores", "Colores y signos", [
          lista(
            "**Verde y signo +**: plata que entra (ingreso).",
            "**Rojo y signo −**: plata que sale (egreso).",
            "**$**: pesos, también escritos como `ARS`.",
            "**US$**: dólares, también escritos como `USD`.",
          ),
          dato("Los pesos y los dólares nunca se suman entre sí ni se convierten: siempre vas a ver un total para cada uno."),
        ]),
        sec("tranquilidad", "¿Y si me equivoco?", [
          lista(
            "Todo queda registrado: quién hizo cada cosa y cuándo.",
            "Nada se borra sin dejar rastro.",
            "Si un dato obligatorio falta, el sistema te avisa antes de guardar.",
          ),
          consejo("Podés recorrer las pantallas sin miedo. Mirar no cambia nada: los datos cambian recién cuando tocás un botón como `Guardar` o `Aprobar`."),
        ]),
      ],
      ver: ["ingresar", "recorrer-la-pantalla", "tu-rol", "palabras"],
    },
    {
      slug: "ingresar",
      titulo: "Ingresar al sistema y salir",
      resumen: "Cómo entrar con tu email y contraseña, y cómo cerrar la sesión.",
      claves: "login iniciar sesion entrar acceder logout cerrar sesion clave bloqueado bloqueo",
      secciones: [
        sec("entrar", "Entrar", [
          pasos(
            "Abrí el navegador de internet (por ejemplo, Chrome) y entrá a la dirección que te pasó el administrador.",
            {
              x: "Completá tus datos y tocá `Ingresar`.",
              img: {
                id: "login",
                alt: "Pantalla de ingreso",
                marcas: [
                  "**Email**: el correo con el que te dieron de alta.",
                  "**Contraseña**: tu clave. Distingue mayúsculas de minúsculas.",
                  "**Ojo**: tocalo para ver lo que escribiste y revisar que esté bien.",
                  "**Ingresar**: entra al sistema.",
                  "**Olvidé mi contraseña**: usalo si no la recordás.",
                ],
              },
            },
            "Si los datos son correctos, vas a ver la pantalla de [Inicio](inicio).",
          ),
        ]),
        sec("no-entra", "No me deja entrar", [
          tabla(
            ["Mensaje", "Qué hacer"],
            ["Email o contraseña incorrectos", "Revisá que no haya espacios de más y que la tecla de mayúsculas no esté activada. Usá el ojo para ver la contraseña."],
            ["Demasiados intentos fallidos", "Fallaste 5 veces seguidas. Esperá 15 minutos o [restablecé la contraseña](contrasena#olvide)."],
          ),
          p("Si los datos están bien y aun así no entra, puede que tu usuario esté desactivado. Hablá con el administrador."),
        ]),
        sec("salir", "Salir", [
          p("Tocá `Cerrar sesión`, abajo de todo en el menú de la izquierda. En el celular, primero abrí el menú."),
          ojo("Si usás una computadora compartida, cerrá siempre la sesión al terminar."),
          dato("Si pasás 12 horas sin usar el sistema, o cerrás el navegador, es posible que te pida los datos de nuevo. Es normal."),
        ]),
      ],
      ver: ["contrasena", "recorrer-la-pantalla"],
    },
    {
      slug: "contrasena",
      titulo: "Cambiar o recuperar tu contraseña",
      resumen: "Qué hacer si la olvidaste o si querés poner otra.",
      claves: "clave password olvide restablecer resetear perfil cambiar mail link",
      pantalla: { href: "/perfil", nombre: "Mi perfil" },
      secciones: [
        sec("cambiar", "Cambiarla (si sabés la actual)", [
          pasos(
            "Tocá **tu nombre**, abajo en el menú de la izquierda. Se abre `Mi perfil`.",
            {
              x: "Completá los tres campos y tocá `Cambiar contraseña`.",
              img: {
                id: "perfil",
                alt: "Mi perfil, cambio de contraseña",
                marcas: [
                  "**Contraseña actual**: la que usás hoy.",
                  "**Nueva contraseña**: la que querés usar. Mínimo 10 caracteres.",
                  "**Repetir nueva contraseña**: escribila otra vez, igual.",
                  "**Cambiar contraseña**: guarda el cambio.",
                ],
              },
            },
          ),
          dato("Al cambiarla, se cierran tus sesiones abiertas en otras computadoras o celulares. La que estás usando sigue abierta."),
        ]),
        sec("olvide", "Recuperarla (si la olvidaste)", [
          pasos(
            "En la pantalla de ingreso, tocá `Olvidé mi contraseña`.",
            { x: "Escribí tu email y tocá `Enviar link`.", img: { id: "recuperar", alt: "Pedido para restablecer la contraseña" } },
            "Abrí tu correo. Te llega un mensaje con un botón para definir una contraseña nueva. Si no está, mirá en **correo no deseado** (spam).",
            "Tocá el botón del mensaje, escribí la contraseña nueva dos veces y tocá `Guardar contraseña`.",
          ),
          ojo("El link dura 60 minutos y sirve una sola vez. Si venció, pedí uno nuevo. Si no te llega ningún correo, hablá con el administrador."),
        ]),
        sec("buena", "Cómo elegir una buena contraseña", [
          lista(
            "Usá una frase fácil de recordar para vos y difícil de adivinar para otros.",
            "No uses tu nombre, tu fecha de nacimiento ni `1234567890`.",
            "No se la digas a nadie: todo lo que se haga con tu usuario queda registrado a tu nombre.",
          ),
        ]),
      ],
      ver: ["ingresar"],
    },
    {
      slug: "recorrer-la-pantalla",
      titulo: "Conocer la pantalla y el menú",
      resumen: "Qué es cada parte de la pantalla y cómo moverte, también desde el celular.",
      claves: "navegar interfaz menu lateral botones celular movil telefono filtros",
      secciones: [
        sec("partes-validador", "La pantalla del Validador", [
          img("pantalla-validador", "La pantalla de una persona con rol Validador", [
            "**Menú**: los lugares a los que podés ir. El que está resaltado es donde estás parado.",
            "**Contenido**: la información de la pantalla que elegiste.",
            "**Tu nombre y tu rol**: tocalo para ir a tu perfil.",
            "**Cerrar sesión**: para salir del sistema.",
          ]),
        ], ["VALIDADOR", "ADMINISTRADOR"]),
        sec("partes-tesorero", "La pantalla del Tesorero", [
          img("pantalla-tesorero", "La pantalla de una persona con rol Tesorero", [
            "**Menú**: los lugares a los que podés ir. El que está resaltado es donde estás parado.",
            "**Contenido**: la información de la pantalla que elegiste.",
            "**Tu nombre y tu rol**: tocalo para ir a tu perfil.",
            "**Cerrar sesión**: para salir del sistema.",
          ]),
        ], ["TESORERO", "ADMINISTRADOR"]),
        sec("partes-admin", "La pantalla del Administrador", [
          img("pantalla-admin", "La pantalla de una persona con rol Administrador", [
            "**Menú**: los lugares a los que podés ir. El que está resaltado es donde estás parado.",
            "**Contenido**: la información de la pantalla que elegiste.",
            "**Tu nombre y tu rol**: tocalo para ir a tu perfil.",
            "**Cerrar sesión**: para salir del sistema.",
          ]),
        ], ["ADMINISTRADOR"]),
        sec("menu", "El menú", [
          p("El menú muestra solo lo que tu rol te permite usar. Si un compañero ve más opciones que vos, es porque tiene otro rol. No es un error."),
        ]),
        sec("celular", "Desde el celular", [
          p("En pantallas chicas el menú está escondido para dejar lugar. Tocá el botón de **tres rayitas**, arriba a la izquierda, para abrirlo."),
          img("celular", "El menú en el celular: cerrado y abierto"),
        ]),
        sec("filtros", "Listas, filtros y buscadores", [
          lista(
            "**Filtros**: son las casillas que están arriba de una lista. Al elegir una opción, la lista se actualiza sola.",
            "**Buscar**: escribí una palabra o un número y esperá un instante. No hace falta tocar Enter.",
            "**Limpiar**: borra todos los filtros y vuelve a mostrar todo.",
            "**Textos subrayados**: al pasar el mouse por un nombre o número, si se subraya, podés tocarlo para ver más detalle.",
            "**Página 1 de…**: las listas largas se dividen en páginas. Usá `Siguiente →` para ver más.",
          ),
          consejo("Si una lista aparece vacía y no debería, lo más común es que haya quedado un filtro puesto. Tocá `Limpiar`."),
        ], "movimientos.gestionar"),
      ],
      ver: ["inicio", "tu-rol"],
    },
    {
      slug: "inicio",
      titulo: "La pantalla de Inicio",
      resumen: "Lo primero que ves al entrar: qué tenés para hacer hoy.",
      claves: "home principal para resolver avisos alertas pendientes agenda proximos dias",
      pantalla: { href: "/", nombre: "Inicio" },
      secciones: [
        sec("validador", "Qué le muestra a un Validador", [
          p("Muestra cuántos movimientos están esperando que los controles. Tocá el aviso para ir directo a la lista."),
          img("inicio-validador", "Inicio de una persona con rol Validador", ["**Aviso**: tocalo para ir a [controlar los movimientos](aprobar-movimientos)."]),
          p("Cuando no queda nada por controlar, vas a leer **Estás al día**."),
        ], ["VALIDADOR", "ADMINISTRADOR"]),
        sec("partes", "Qué muestra", [
          img("inicio-gestion", "Pantalla de Inicio", [
            "**Accesos rápidos**: botones para lo que más se usa.",
            "**Para resolver**: lo que necesita tu atención. Tocá un aviso para ir a la pantalla donde se resuelve.",
            "**Próximos 7 días**: los pagos y cobros previstos, ordenados por fecha.",
            "**Totales**: cuánto hay que pagar y cuánto se espera cobrar en esos días.",
          ]),
        ], "movimientos.gestionar"),
        sec("avisos", "Qué significa cada aviso", [
          tabla(
            ["Aviso", "Qué hacer"],
            ["Cheques vencidos o por vencer", "Revisar si el banco ya los pagó. Ver [cheques](cheques-como-funcionan)."],
            ["Cuotas vencidas sin pago registrado", "[Registrar el pago](pagar-cuota) o corregir la fecha."],
            ["Movimientos pendientes de control", "[Aprobarlos o rechazarlos](aprobar-movimientos)."],
            ["Movimientos rechazados", "[Corregirlos y reenviarlos](corregir-rechazado). Se avisan durante 30 días."],
            ["Extractos en revisión", "[Confirmar el extracto](revisar-extracto)."],
            ["Líneas de extracto sin conciliar", "[Conciliar las líneas](conciliar-lineas) que faltan."],
          ),
          dato("Solo aparece lo que tiene algo pendiente. El ícono rojo marca lo que ya está vencido; el amarillo, lo que puede esperar un poco más."),
        ], "movimientos.gestionar"),
        sec("agenda", "Los próximos 7 días", [
          lista(
            "Incluye cheques, cuotas y movimientos con fecha desde hoy hasta dentro de 7 días.",
            "La etiqueta `Pendiente de control` indica que todavía nadie lo aprobó.",
            "Los cheques con fecha de pago ya cumplida no están en la lista, porque pueden cobrarse cualquier día. Se avisan en una nota debajo.",
          ),
        ], "movimientos.gestionar"),
      ],
      ver: ["rutina-diaria"],
    },
    {
      slug: "imprimir-exportar",
      titulo: "Imprimir o guardar en PDF o Excel",
      resumen: "Sacar cualquier pantalla del sistema.",
      claves: "imprimir impresora exportar descargar bajar pdf excel planilla reporte listado xlsx",
      secciones: [
        sec("como", "Cómo se hace", [
          p("Todas las pantallas tienen tres botones arriba a la derecha:"),
          img("exportar", "Botones para imprimir y exportar", [
            "**Imprimir**: abre la impresión del navegador, sin el menú ni los botones.",
            "**PDF**: descarga un archivo listo para mandar o archivar.",
            "**Excel**: descarga una planilla, con los importes y las fechas listos para sumar y ordenar.",
          ]),
          lista(
            "Sale **lo que estás viendo**, con los filtros que hayas elegido.",
            "El PDF y el Excel traen **todas las filas** del filtro, aunque en la pantalla estén repartidas en varias páginas. La impresión trae solo la página que se ve.",
            "Los gráficos salen al imprimir. En el PDF y el Excel van sus datos, en una tabla.",
          ),
          consejo("Para sacar un listado corto, primero filtrá y después exportá."),
        ]),
      ],
      ver: ["buscar-movimientos"],
    },
    {
      slug: "tu-rol",
      titulo: "Qué puede hacer cada rol",
      resumen: "Tu rol define qué pantallas ves y qué podés hacer.",
      claves: "permisos acceso funciones responsabilidades perfil no veo no aparece",
      secciones: [
        sec("validador", "Validador", [
          p("Es la persona que **controla**. Revisa los movimientos que cargaron otros y decide si están bien."),
          lista(
            "Ve los movimientos pendientes de control de las cuentas que le asignaron.",
            "Los [aprueba](aprobar-movimientos) o los [rechaza con un motivo](rechazar-movimientos).",
            "No carga ni modifica movimientos.",
          ),
        ], ["VALIDADOR", "ADMINISTRADOR"]),
        sec("tesorero", "Tesorero", [
          p("Es la persona que **opera** el día a día, en las cuentas que le asignaron."),
          lista(
            "Carga, busca y corrige [movimientos](cargar-movimiento).",
            "Sigue los [cheques](cheques-como-funcionan) y los [préstamos](crear-prestamo).",
            "Compara el sistema con el banco: la [conciliación](conciliacion-como-funciona).",
            "Consulta saldos y proyecciones.",
            "También puede aprobar y rechazar movimientos.",
            "Hace el seguimiento de los [cheques rechazados](seguimiento-rechazados).",
            "Fija la [fecha de cierre](fecha-de-cierre) de cada cuenta.",
            "Puede ver las sociedades, las cuentas y las cuentas contables, pero no crearlas.",
          ),
        ], ["TESORERO", "ADMINISTRADOR"]),
        sec("administrador", "Administrador", [
          p("Es la persona **responsable del sistema**. Puede hacer todo lo anterior en todas las cuentas y, además:"),
          lista(
            "Crea [sociedades y cuentas bancarias](crear-sociedad), y [cuentas contables](cuentas-contables).",
            "Crea [usuarios](crear-usuario), elige su rol y las cuentas que ven.",
            "Consulta la [auditoría](auditoria) y la [configuración](configuracion).",
          ),
        ], ["ADMINISTRADOR"]),
        sec("cuentas", "Las cuentas que ves", [
          p("Además del rol, el administrador te asigna cuentas. Solo vas a ver información de esas cuentas. Si te falta una, pedísela."),
        ]),
      ],
      ver: ["que-es", "rutina-diaria"],
    },
    {
      slug: "rutina-diaria",
      titulo: "Qué hacer cada día",
      resumen: "Una lista corta para no olvidarte de nada.",
      claves: "rutina diario tareas checklist orden trabajo semana mes",
      secciones: [
        sec("validador", "Si controlás movimientos", [
          pasos(
            "Entrá al sistema y mirá el aviso de **Inicio**.",
            "Abrí `Pendientes de control`.",
            "Compará cada movimiento con su comprobante. Guiate con [qué revisar antes de aprobar](que-revisar).",
            "Aprobá lo correcto y rechazá lo que tenga errores, explicando el motivo.",
            "Terminaste cuando la lista queda vacía.",
          ),
        ], ["VALIDADOR", "ADMINISTRADOR"]),
        sec("tesorero", "Si operás la tesorería", [
          p("**Todos los días:**"),
          pasos(
            "Mirá [Inicio](inicio) y resolvé primero lo que está en rojo.",
            "[Cargá los ingresos y egresos](cargar-movimiento) del día.",
            "[Corregí los rechazados](corregir-rechazado) y reenvialos.",
            "Marcá los [cheques que el banco ya pagó o cobró](imputar-cheque).",
            "Registrá las [cuotas](pagar-cuota) que se pagaron.",
          ),
          p("**Cada vez que el banco entrega un resumen (por lo general, una vez por mes):**"),
          pasos(
            "[Importá el extracto](importar-extracto).",
            "[Revisalo y confirmalo](revisar-extracto).",
            "[Conciliá las líneas](conciliar-lineas) hasta que no quede ninguna pendiente.",
            "Cuando esté todo bien, [fijá la fecha de cierre](fecha-de-cierre).",
          ),
        ], ["TESORERO", "ADMINISTRADOR"]),
        sec("administrador", "Si administrás el sistema", [
          lista(
            "Cuando entra o se va alguien, [creá](crear-usuario) o [desactivá](administrar-usuario#desactivar) su usuario.",
            "Cada tanto, mirá la [auditoría](auditoria) para ver que todo esté en orden.",
          ),
        ], ["ADMINISTRADOR"]),
      ],
      ver: ["inicio"],
    },
    {
      slug: "palabras",
      titulo: "Diccionario: qué significa cada palabra",
      resumen: "Las palabras que usa el sistema, en lenguaje simple.",
      claves: "glosario significado definicion que es terminos vocabulario",
      secciones: [
        sec("basicas", "Palabras básicas", [
          tabla(
            ["Palabra", "Qué significa"],
            ["Movimiento", "Una entrada o una salida de plata."],
            ["Ingreso", "Plata que entra."],
            ["Egreso", "Plata que sale."],
            ["Importe", "La cantidad de plata."],
            ["Detalle", "Una descripción corta: de qué se trata el movimiento."],
            ["Sociedad", "Cada una de las empresas del grupo."],
            ["Cuenta", "Una cuenta del banco. Puede tener pesos, dólares o las dos monedas."],
            ["Cuenta contable", "Una categoría para ordenar los movimientos. Por ejemplo: ventas, sueldos o impuestos. No es una cuenta del banco."],
            ["Comprobante", "El papel o archivo que respalda el movimiento: un recibo, una orden de pago, una transferencia."],
            ["Orden de pago (OP)", "El documento interno que autoriza un pago. Lleva un número."],
            ["Recibo", "El documento que se le da a quien nos paga. Lleva un número."],
            ["Pendiente de control", "Cargado, pero todavía sin revisar."],
            ["ARS y USD", "Pesos argentinos y dólares."],
          ),
        ]),
        sec("operacion", "Palabras de la operación", [
          tabla(
            ["Palabra", "Qué significa"],
            ["Maestro", "La lista de todos los movimientos aprobados."],
            ["Cheque físico", "El cheque en papel."],
            ["eCheq", "El cheque electrónico, que se maneja desde el banco por internet."],
            ["En cartera", "Un cheque que todavía no se cobró ni se pagó en el banco."],
            ["Fecha de cierre", "El día hasta el que la conciliación ya se controló y está bien."],
            ["Nota de débito interna", "El documento propio con el que se registra un cheque rechazado."],
            ["Imputar un cheque", "Avisarle al sistema que el banco ya lo pagó o lo acreditó, y qué día."],
            ["Compromiso", "Un pago previsto en cuotas: un préstamo, un leasing u otro."],
            ["Leasing", "Un alquiler con opción a compra, que se paga en cuotas."],
            ["Cuota proyectada", "Una cuota futura, que todavía no se pagó."],
            ["Extracto", "El resumen que entrega el banco con todo lo que pasó en la cuenta."],
            ["Conciliar", "Comparar el extracto del banco con el sistema y unir cada línea con su movimiento."],
            ["Saldo real", "La plata que hay hoy en la cuenta, según lo aprobado que ya pasó por el banco."],
            ["Saldo proyectado", "La plata que debería haber en una fecha futura, contando lo que falta pagar y cobrar."],
            ["Neto", "Los ingresos menos los egresos."],
          ),
        ], "movimientos.gestionar"),
        sec("administracion", "Palabras de la administración", [
          tabla(
            ["Palabra", "Qué significa"],
            ["Rol", "El tipo de usuario. Define qué puede hacer."],
            ["Acceso", "Permiso para ver una cuenta determinada."],
            ["Saldo inicial", "La plata que había en la cuenta el día en que se empezó a usar el sistema."],
            ["CBU", "El número de 22 dígitos que identifica una cuenta bancaria."],
            ["Auditoría", "El registro de todo lo que hizo cada usuario."],
            ["IP", "Un número que identifica el equipo o la red desde donde se hizo algo."],
          ),
        ], "usuarios.gestionar"),
      ],
      ver: ["que-es"],
    },
  ],
};
