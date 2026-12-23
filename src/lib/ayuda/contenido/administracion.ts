import type { Categoria } from "../tipos";
import { consejo, dato, img, lista, ojo, p, pasos, sec, tabla } from "../tipos";

export const ADMINISTRACION: Categoria = {
  id: "administracion",
  titulo: "Configuración y administración",
  descripcion: "Empresas, cuentas, categorías y usuarios.",
  icono: "building",
  articulos: [
    {
      slug: "puesta-en-marcha",
      titulo: "Poner en marcha el sistema",
      resumen: "Qué cargar primero, y en qué orden, cuando el sistema está vacío.",
      claves: "empezar de cero instalacion inicial orden configurar primera vez",
      para: "estructura.gestionar",
      secciones: [
        sec("orden", "El orden", [
          pasos(
            "[Creá las sociedades](crear-sociedad): las empresas del grupo.",
            "[Agregá sus cuentas bancarias](crear-sociedad#cuenta), con el saldo inicial.",
            "[Cargá las cuentas contables](cuentas-contables): las categorías.",
            "[Creá los usuarios](crear-usuario) y asignales sus cuentas.",
            "[Cargá los préstamos](crear-prestamo) que estén en curso, solo con las cuotas que faltan.",
            "Cargá los [cheques](medios-de-pago#cheque) que todavía no pasaron por el banco.",
            "Listo: ya se puede operar.",
          ),
          consejo("Hacelo en ese orden: no se puede cargar un movimiento si antes no existen una cuenta bancaria y una cuenta contable."),
        ]),
      ],
      ver: ["crear-sociedad", "crear-usuario"],
    },
    {
      slug: "ver-sociedades",
      titulo: "Ver las sociedades y cuentas",
      resumen: "Dónde consultar los datos de cada empresa y sus cuentas.",
      claves: "empresas cbu alias numero de cuenta banco datos saldo inicial",
      pantalla: { href: "/sociedades", nombre: "Sociedades y cuentas" },
      para: "estructura.ver",
      secciones: [
        sec("ver", "Cómo verlas", [
          pasos(
            { x: "En el menú, entrá a `Sociedades y cuentas`. Hay un recuadro por empresa.", img: { id: "sociedades", alt: "Sociedades y cuentas" } },
            { x: "Tocá una empresa para ver sus cuentas.", img: { id: "sociedad-detalle", alt: "Cuentas de una sociedad", marcas: ["**Banco y número** de cuenta.", "**CBU y alias**, para recibir transferencias.", "**Moneda**.", "**Saldo inicial** y desde qué fecha."] } },
          ),
        ]),
        sec("falta", "Si falta una cuenta", [p("Ves solo las cuentas que te asignaron. Crear cuentas o darte acceso es tarea del administrador.")], ["TESORERO", "ADMINISTRADOR"]),
      ],
      ver: ["crear-sociedad"],
    },
    {
      slug: "crear-sociedad",
      titulo: "Crear una sociedad y sus cuentas bancarias",
      resumen: "Dar de alta una empresa, sus cuentas y el saldo inicial.",
      claves: "nueva empresa alta cuenta banco saldo inicial cbu cuit moneda dolares desactivar editar",
      pantalla: { href: "/sociedades", nombre: "Sociedades y cuentas" },
      para: "estructura.gestionar",
      secciones: [
        sec("sociedad", "Crear la sociedad", [
          pasos("Entrá a `Sociedades y cuentas` y tocá `Nueva sociedad`.", { x: "Escribí el nombre y, si lo tenés, el CUIT (11 números). Tocá `Crear sociedad`.", img: { id: "sociedad-nueva", alt: "Nueva sociedad" } }),
        ]),
        sec("cuenta", "Agregar una cuenta bancaria", [
          pasos(
            "Dentro de la sociedad, tocá `Nueva cuenta bancaria`.",
            {
              x: "Completá los datos y tocá `Crear cuenta`.",
              img: {
                id: "cuenta-nueva",
                alt: "Nueva cuenta bancaria",
                marcas: [
                  "**Banco** y **número** de cuenta.",
                  "**CBU** (22 números) y **alias**. Son opcionales, pero con el CBU el sistema reconoce sola la cuenta al [importar extractos](importar-extracto).",
                  "**Monedas**: marcá pesos, dólares o las dos.",
                  "**Saldo inicial**: la plata que había en la cuenta.",
                  "**Fecha del saldo inicial**: el día de ese saldo.",
                ],
              },
            },
          ),
        ]),
        sec("saldo-inicial", "El saldo inicial es muy importante", [
          p("Todos los saldos del sistema se calculan a partir de este número. Si está mal, **todo da mal**."),
          lista(
            "Elegí el día en que empiezan a usar el sistema.",
            "Poné el saldo con el que la cuenta **arrancó** ese día, según el banco.",
            "A partir de ese día, cargá todos los movimientos. Lo anterior no hace falta: ya está incluido en el saldo.",
          ),
          ojo("Los movimientos de ese mismo día también suman. Por eso tiene que ser el saldo del **comienzo** del día y no el del final."),
        ]),
        sec("editar", "Editar o desactivar", [
          lista(
            "**Cuenta**: en la sociedad, tocá el lápiz a la derecha de la cuenta.",
            "**Sociedad**: los datos están al final de su pantalla.",
            "Las cuentas y sociedades **no se borran**: se desactivan quitando la marca de `Activa`. Su historia se conserva, pero no se pueden usar en movimientos nuevos.",
          ),
        ]),
      ],
      ver: ["cuentas-contables", "administrar-usuario"],
    },
    {
      slug: "cuentas-contables",
      titulo: "Cuentas contables (categorías)",
      resumen: "Cómo crear y editar las categorías de los movimientos.",
      claves: "categorias rubros plan de cuentas codigo agregar clasificar",
      pantalla: { href: "/cuentas-contables", nombre: "Cuentas contables" },
      para: "cuentasContables.gestionar",
      secciones: [
        sec("que", "Para qué sirven", [p("Cada movimiento lleva una categoría: ventas, sueldos, impuestos, fletes. Así después se puede saber [cuánto se gastó en cada cosa](consulta-cuenta-contable).")]),
        sec("crear", "Crear una", [
          pasos(
            "En el menú, entrá a `Cuentas contables`.",
            { x: "Completá el código y la descripción, y tocá `Agregar`.", img: { id: "cuentas-contables", alt: "Cuentas contables", marcas: ["**Buscar** por código o descripción.", "**Editar** una existente.", "**Código**: letras, números, punto o guion. No se puede repetir.", "**Descripción**: un nombre claro.", "**Agregar**"] } },
          ),
          consejo("Usá los mismos códigos que el contador: va a ser más fácil comparar."),
          dato("Solo el administrador puede crear y editar cuentas contables. Los tesoreros las ven y las usan."),
        ]),
        sec("desactivar", "Dejar de usar una", [p("Tocá `Editar`, quitá la marca de `Activa` y guardá. No se borra, pero ya no se puede elegir en movimientos nuevos.")]),
      ],
      ver: ["consulta-cuenta-contable"],
    },
    {
      slug: "crear-usuario",
      titulo: "Crear un usuario",
      resumen: "Dar acceso a una persona nueva, con su rol y sus cuentas.",
      claves: "alta usuario nuevo empleado permisos rol accesos cuentas asignar",
      pantalla: { href: "/usuarios/nuevo", nombre: "Nuevo usuario" },
      para: "usuarios.gestionar",
      secciones: [
        sec("rol", "Primero, elegí el rol", [
          tabla(
            ["Rol", "Para quién"],
            ["Validador", "Solo controla: aprueba o rechaza."],
            ["Tesorero", "Carga y opera el día a día."],
            ["Administrador", "Responsable del sistema. Ve y hace todo."],
          ),
          consejo("Dale a cada persona el rol más chico que le alcance para trabajar. Siempre podés cambiarlo después."),
          p("Más detalle en [Qué puede hacer cada rol](tu-rol)."),
        ]),
        sec("pasos", "Paso a paso", [
          pasos(
            "En el menú, entrá a `Usuarios y accesos` y tocá `Nuevo usuario`.",
            {
              x: "Completá los datos y tocá `Crear usuario`.",
              img: {
                id: "usuario-nuevo",
                alt: "Nuevo usuario, con datos de ejemplo",
                marcas: [
                  "**Nombre** y **email**. Con ese email va a ingresar.",
                  "**Contraseña inicial**: mínimo 10 caracteres.",
                  "**Rol**.",
                  "**Tablero de control**: solo para tesoreros. Marcalo si tiene que ver los saldos generales.",
                  "**Accesos**: las cuentas que va a poder ver. Marcá una empresa entera, una cuenta o solo una moneda.",
                ],
              },
            },
            "Pasale a la persona la dirección del sistema, su email y la contraseña. Pedile que la [cambie](contrasena) la primera vez que entre.",
          ),
          ojo("Si no marcás ninguna cuenta en `Accesos`, la persona entra pero no ve nada."),
          dato("El administrador ve todas las cuentas, por eso no tiene la sección de accesos."),
        ]),
      ],
      ver: ["administrar-usuario", "tu-rol"],
    },
    {
      slug: "administrar-usuario",
      titulo: "Modificar o desactivar un usuario",
      resumen: "Cambiar el rol o las cuentas, ayudar con la contraseña o dar de baja.",
      claves: "editar usuario baja desactivar empleado se fue contraseña resetear sesiones permisos cambiar rol bloqueado",
      pantalla: { href: "/usuarios", nombre: "Usuarios y accesos" },
      para: "usuarios.gestionar",
      secciones: [
        sec("lista", "La lista de usuarios", [p("Entrá a `Usuarios y accesos` y tocá el nombre de la persona."), img("usuarios", "Usuarios y accesos")]),
        sec("ficha", "Cambiar datos, rol o cuentas", [
          img("usuario-ficha", "Ficha de un usuario", [
            "**Datos y rol**.",
            "**Usuario activo**: si lo desmarcás, no puede entrar.",
            "**Accesos**: las cuentas que ve.",
            "**Enviar link**: le manda un correo para que elija otra contraseña.",
            "**Cerrar todas las sesiones**: lo saca del sistema en todos sus equipos.",
          ]),
          p("Cuando termines, tocá `Guardar cambios`. Si cambiaste el rol, la persona va a tener que ingresar de nuevo."),
        ]),
        sec("desactivar", "Cuando alguien se va de la empresa", [
          pasos("Abrí su usuario.", "Quitá la marca de `Usuario activo`.", "Tocá `Guardar cambios`. Sale del sistema en el acto y no puede volver a entrar."),
          dato("Los usuarios no se borran, para conservar el registro de lo que hicieron."),
        ]),
        sec("clave", "Cuando alguien olvidó la contraseña", [
          p("Puede [recuperarla solo](contrasena#olvide). Si no puede, abrí su usuario y tocá `Enviar link de restablecimiento`. El link dura 60 minutos."),
          p("Si aparece un error de envío, el correo del sistema no está configurado o su clave dejó de servir: un administrador lo revisa en [Configuración](configuracion#correo)."),
        ]),
        sec("limites", "Qué no se puede hacer", [lista("Quitarte a vos mismo el rol de administrador ni desactivarte.", "Dejar el sistema sin ningún administrador activo.")]),
      ],
      ver: ["crear-usuario", "auditoria"],
    },
    {
      slug: "auditoria",
      titulo: "Auditoría: quién hizo qué",
      resumen: "El registro completo de la actividad de los usuarios.",
      claves: "registro log historial actividad seguimiento control ingresos fallidos",
      pantalla: { href: "/auditoria", nombre: "Auditoría" },
      para: "auditoria.ver",
      secciones: [
        sec("pantalla", "Cómo usarla", [
          img("auditoria", "Auditoría", [
            "**Buscar**: una palabra, un nombre o un número de movimiento.",
            "**Filtros**: por usuario, acción y fechas.",
            "**Actividad**: qué se hizo.",
            "**Referencia**: sobre qué. Tocala para abrirlo.",
            "**IP**: desde qué equipo o red.",
          ]),
        ]),
        sec("ejemplos", "Ejemplos", [
          tabla(
            ["Quiero saber…", "Qué hacer"],
            ["Qué hizo una persona hoy", "Elegila en `Usuario` y poné la fecha de hoy en `Desde`."],
            ["Quién cambió un movimiento", "Buscá su número. También está en el [historial del movimiento](ver-editar-movimiento)."],
            ["Si alguien intentó entrar sin permiso", "Buscá `fallido`."],
          ),
          dato("Desde las pantallas del sistema nadie puede modificar ni borrar este registro."),
        ]),
      ],
      ver: ["administrar-usuario"],
    },
    {
      slug: "configuracion",
      titulo: "Configuración: el correo del sistema",
      resumen: "Desde qué cuenta se mandan los emails.",
      claves: "servidor gmail correo email mail clave contraseña aplicacion",
      pantalla: { href: "/configuracion", nombre: "Configuración" },
      para: "configuracion.gestionar",
      secciones: [
        sec("correo", "La cuenta que manda los emails", [
          p("El sistema solo manda emails para restablecer contraseñas. Salen desde la cuenta de Gmail que cargues acá."),
          pasos(
            "En la cuenta de Google, activá la **verificación en dos pasos**, si no está activada.",
            "Entrá a `myaccount.google.com/apppasswords` y creá una **contraseña de aplicación**. Google muestra 16 letras.",
            "En `Configuración`, completá `Cuenta de Gmail` y pegá esas letras en `Clave`.",
            "Dejá `Servidor SMTP` en `smtp.gmail.com` y `Puerto SMTP` en `465`: son los de Gmail.",
            "En `Nombre del remitente` poné solo el nombre que van a ver quienes reciben los emails. El sistema le agrega la cuenta: `BankApp <cuenta@gmail.com>`.",
            "Tocá `Guardar`. El sistema prueba la conexión y solo guarda si funciona.",
          ),
          ojo("La clave común de Gmail no sirve: tiene que ser una contraseña de aplicación."),
          dato("La clave guardada no se vuelve a mostrar. Para cambiarla, escribí la nueva; si dejás el campo vacío, se conserva la anterior. Si cambiás la cuenta o el servidor, hay que escribirla de nuevo."),
        ]),
      ],
      ver: ["auditoria"],
    },
  ],
};
