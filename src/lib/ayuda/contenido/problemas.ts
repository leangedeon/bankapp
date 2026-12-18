import type { Categoria } from "../tipos";
import { lista, p, sec } from "../tipos";

export const PROBLEMAS: Categoria = {
  id: "problemas",
  titulo: "Dudas y problemas frecuentes",
  descripcion: "Respuestas rápidas a lo que más se pregunta.",
  icono: "help",
  articulos: [
    {
      slug: "preguntas",
      titulo: "Preguntas frecuentes",
      resumen: "Si algo no sale como esperabas, buscalo acá.",
      claves: "problema error duda no funciona no aparece no puedo ayuda soporte consulta faq",
      secciones: [
        sec("no-veo-opcion", "No veo una opción que otra persona sí ve", [p("Cada rol ve cosas distintas. Mirá [qué puede hacer tu rol](tu-rol). Si la necesitás para trabajar, pedísela al administrador.")]),
        sec("sin-cuentas", "Dice que no tengo cuentas asignadas", [p("El administrador todavía no te dio acceso a ninguna cuenta del banco. Pedíselo.")]),
        sec("lista-vacia-control", "La lista de pendientes está vacía", [p("Es una buena noticia: no queda nada por controlar en tus cuentas. Si esperabas ver algo, puede que otra persona ya lo haya controlado o que sea de una cuenta que no tenés asignada.")], "pendientes.validar"),
        sec("no-abre-movimiento", "Ya no puedo abrir un movimiento que controlé", [p("Como Validador ves solo los movimientos pendientes. Cuando lo aprobás o lo rechazás, deja de estar a tu alcance. Si necesitás un dato, pedíselo a un tesorero.")], ["VALIDADOR", "ADMINISTRADOR"]),
        sec("saldo-no-coincide", "El saldo no coincide con el del banco", [
          p("Revisá, en este orden:"),
          lista(
            "¿Hay movimientos **pendientes de control**? Todavía no suman al saldo real.",
            "¿Hay [cheques](imputar-cheque) que el banco ya procesó y siguen en cartera?",
            "¿Faltan cargar comisiones o impuestos del banco? La [conciliación](conciliar-lineas) te lo muestra.",
            "¿El saldo inicial de la cuenta es correcto? Lo puede ver y corregir el administrador.",
          ),
        ], "movimientos.gestionar"),
        sec("no-aparece-cuenta", "No aparece la cuenta o la categoría que necesito", [p("Puede estar desactivada o no existir. Las [cuentas contables](cuentas-contables) las podés crear vos. Las cuentas del banco, solo el administrador.")], ["TESORERO", "ADMINISTRADOR"]),
        sec("cargado-dos-veces", "Cargué algo dos veces", [p("Si todavía está pendiente, [rechazá](rechazar-movimientos) uno de los dos con el motivo `Repetido`. Si ya está aprobado, mirá [si se puede borrar un movimiento](ver-editar-movimiento#borrar).")], "movimientos.gestionar"),
        sec("inactividad", "El sistema me pide ingresar otra vez", [p("Pasa si estuviste 12 horas sin usarlo, si cerraste el navegador, si cambiaste la contraseña en otro equipo o si el administrador cambió tu rol. Volvé a [ingresar](ingresar).")]),
        sec("no-responde", "La página no carga o quedó trabada", [
          lista("Actualizá la página con la tecla **F5**. En Mac, con Comando + R.", "Comprobá que tengas conexión. El sistema puede funcionar solo desde la red de la empresa.", "Cerrá el navegador y volvé a entrar.", "Si sigue igual, avisale al administrador."),
        ]),
        sec("pedir-ayuda", "Cómo pedir ayuda", [
          p("Para que te puedan ayudar rápido, contá:"),
          lista("en qué pantalla estabas;", "qué querías hacer;", "qué mensaje apareció, copiado tal cual o con una foto de la pantalla;", "el número del movimiento, si hay uno."),
          p("Nunca mandes tu contraseña."),
        ]),
      ],
      ver: ["tu-rol", "palabras"],
    },
  ],
};
