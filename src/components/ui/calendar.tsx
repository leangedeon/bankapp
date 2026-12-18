"use client"

import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react"
import { DayPicker, type DropdownProps } from "react-day-picker"
import { es } from "react-day-picker/locale/es"
import { cn } from "cn"

import { Selector } from "@/components/selector"

const MESES = Array.from({ length: 12 }, (_, i) => {
  const s = new Date(2024, i, 1).toLocaleDateString("es-AR", { month: "long" })
  return s.charAt(0).toUpperCase() + s.slice(1)
})

const navCls =
  "inline-flex size-8 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 aria-disabled:pointer-events-none aria-disabled:opacity-40"

/** Mes y año, con la misma lista desplegable que el resto de la app. */
function MesAnio({ options = [], value, onChange, disabled, "aria-label": ariaLabel }: DropdownProps) {
  return (
    <Selector
      value={value as number}
      onChange={onChange}
      disabled={disabled}
      aria-label={ariaLabel}
      opciones={options.map((o) => ({ id: o.value, label: o.label, disabled: o.disabled }))}
      triggerClassName="justify-start gap-1 border-transparent px-1.5 font-medium hover:bg-muted dark:bg-transparent"
    />
  )
}

/** Calendario en español (semana de lunes a domingo) con el estilo de la app. */
function Calendar({ className, ...props }: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      locale={es}
      captionLayout="dropdown"
      showOutsideDays
      fixedWeeks
      className={cn("w-fit", className)}
      formatters={{ formatMonthDropdown: (d) => MESES[d.getMonth()] }}
      classNames={{
        months: "relative",
        month: "grid gap-2",
        nav: "absolute top-0 right-0 z-10 flex",
        button_previous: navCls,
        button_next: navCls,
        month_caption: "flex h-8 items-center pr-16",
        dropdowns: "flex items-center gap-0.5",
        chevron: "size-4",
        month_grid: "border-collapse",
        weekday: "size-9 text-xs font-normal text-muted-foreground",
        day: "group/dia p-0 text-center",
        day_button:
          "inline-flex size-9 cursor-pointer items-center justify-center rounded-lg text-sm tabular-nums outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none group-data-[today=true]/dia:font-semibold group-data-[today=true]/dia:ring-1 group-data-[today=true]/dia:ring-border group-data-[selected=true]/dia:bg-primary group-data-[selected=true]/dia:text-primary-foreground",
        outside: "text-muted-foreground/60",
        disabled: "opacity-40",
      }}
      components={{
        Dropdown: MesAnio,
        Chevron: ({ orientation, className }) => {
          const Icono =
            orientation === "left" ? ChevronLeftIcon : ChevronRightIcon
          return <Icono className={className} />
        },
      }}
      {...props}
    />
  )
}

export { Calendar }
