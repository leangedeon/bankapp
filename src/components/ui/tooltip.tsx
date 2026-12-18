"use client"

import * as React from "react"
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"
import { cn } from "cn"

/**
 * Texto de ayuda al pasar el mouse (reemplaza al atributo `title`). En
 * pantallas táctiles se muestra al tocar. Envuelve el contenido en un <span>,
 * que recibe `className`.
 */
function Tooltip({
  texto,
  children,
  className,
  disabled,
  soloSiCorta,
  enfocable,
  tactil = true,
}: {
  texto: string
  children: React.ReactNode
  className?: string
  disabled?: boolean
  /** Se muestra solo si el contenido quedó recortado. */
  soloSiCorta?: boolean
  /** Permite llegar con Tab, para información que no está en otro lado. */
  enfocable?: boolean
  /** Mostrar al tocar. Apagar si tocar ya hace otra cosa (botones, links). */
  tactil?: boolean
}) {
  const [abierto, setAbierto] = React.useState(false)
  const ref = React.useRef<HTMLSpanElement>(null)

  const cambiar = (abrir: boolean) => {
    const el = ref.current
    const recortado = !!el && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)
    setAbierto(abrir && (!soloSiCorta || recortado))
  }

  // Al tocar afuera se cierra (en táctil no hay "salir" con el mouse).
  React.useEffect(() => {
    if (!abierto) return
    const fuera = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener("pointerdown", fuera)
    return () => document.removeEventListener("pointerdown", fuera)
  }, [abierto])

  return (
    <TooltipPrimitive.Root open={abierto && !disabled} onOpenChange={cambiar}>
      <TooltipPrimitive.Trigger
        delay={250}
        render={<span ref={ref} />}
        tabIndex={enfocable ? 0 : undefined}
        onPointerUp={(e) => {
          if (tactil && e.pointerType === "touch") cambiar(!abierto)
        }}
        className={cn(enfocable && "rounded outline-none focus-visible:ring-3 focus-visible:ring-ring/50", className)}
      >
        {children}
      </TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Positioner sideOffset={6} collisionPadding={8} className="z-[60]">
          <TooltipPrimitive.Popup
            data-slot="tooltip"
            className="max-w-xs origin-(--transform-origin) rounded-lg bg-foreground px-2.5 py-1.5 text-xs text-pretty break-words text-background shadow-lg duration-100 data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95 motion-reduce:animate-none"
          >
            {texto}
          </TooltipPrimitive.Popup>
        </TooltipPrimitive.Positioner>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  )
}

export { Tooltip }
