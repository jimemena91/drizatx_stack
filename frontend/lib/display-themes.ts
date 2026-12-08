import type { CSSProperties } from "react"

/**
 * Temas visuales de la pantalla de display (/display).
 *
 * El tema activo sale de la configuración `signageTheme` de cada cliente.
 * Para agregar un estilo nuevo: sumar un bloque en DISPLAY_THEMES. No hace
 * falta tocar la pantalla ni el componente de tickets.
 *
 * Reglas:
 * - `header.from` y `header.to` van en hex de 6 dígitos (#RRGGBB): el
 *   encabezado les agrega transparencia concatenando dos dígitos.
 * - Si un tema no define `surface` o `tickets`, esa parte queda con la base
 *   oscura de siempre (tickets ámbar y verdes).
 * - Un valor de `signageTheme` que no figure acá (por ejemplo los históricos
 *   "corporate" o "minimal") cae en "marca": colores de marca del cliente
 *   (`brandPrimaryColor` / `brandSecondaryColor`) sobre la base oscura, que es
 *   exactamente cómo se veía la pantalla antes de existir los temas.
 */

export type DisplayThemeHeader = {
  /** Inicio del degradado del encabezado (#RRGGBB). */
  from: string
  /** Fin del degradado del encabezado (#RRGGBB). */
  to: string
  /** Nombre del comercio, iniciales y visualizador de audio. Por defecto usa `to`. */
  accent?: string
  /** Fecha debajo del reloj. */
  muted?: string
}

export type DisplayThemeSurface = {
  /** Fondo de toda la pantalla (color o degradado CSS). */
  pageBackground: string
  text: string
  mutedText: string
  /** Marco exterior de la lista de turnos. */
  panelBackground: string
  panelBorder: string
  /** Bloque de promociones y mensajes. */
  cardBackground: string
  cardBorder: string
  /** Sombra del bloque de promociones (rgba). Opcional: por defecto, la sombra oscura de siempre. */
  cardShadow?: string
  /** Botones flotantes (audio, volver). */
  buttonBackground: string
  buttonBorder: string
}

/** Imagen que ocupa el lugar del logo mientras el tema está activo. */
export type DisplayThemeEmblem = {
  src: string
  alt: string
  /** Fondo del recuadro. Por defecto, blanco. */
  background?: string
}

/** Colores de una tarjeta de turno. */
export type DisplayTicketPalette = {
  /** Borde de la tarjeta (color o degradado CSS). */
  frame: string
  /** Resplandor alrededor de la tarjeta (rgba). */
  glow: string
  /** Fondo de la tarjeta (color o degradado CSS). */
  background: string
  /** Número, servicio y puesto. */
  text: string
  /** Etiqueta "Llamando" / "Atendido". */
  badgeBackground: string
  badgeText: string
  /** Recuadro del puesto. */
  chipBackground: string
  chipBorder: string
}

export type DisplayThemeTickets = {
  /** Contenedor de la lista de turnos. */
  containerBackground: string
  containerBorder: string
  /** Sombra del contenedor (rgba). Opcional: por defecto, la sombra oscura de siempre. */
  containerShadow?: string
  text: string
  mutedText: string
  /** Aro, destello y ondas al llamar un turno, como "R, G, B". */
  highlightRgb: string
  /** Título "Turnos en llamado". */
  calledLabel: string
  /** Título "Turnos atendidos". */
  attendedLabel: string
  /** El turno que se está llamando (primera tarjeta). */
  hero: DisplayTicketPalette
  /** Otros turnos en llamado. */
  called: DisplayTicketPalette
  /** Turnos atendidos. */
  attended: DisplayTicketPalette
}

export type DisplayThemeDefinition = {
  label: string
  header?: DisplayThemeHeader
  /** Si el cliente no tiene logo, reemplaza a las iniciales; si lo tiene, se muestra al lado. */
  emblem?: DisplayThemeEmblem
  surface?: DisplayThemeSurface
  tickets?: DisplayThemeTickets
}

export const FALLBACK_DISPLAY_THEME_ID = "marca"

/** Lazo rosa de la lucha contra el cáncer de mama, como imagen incrustada (no depende de archivos). */
const LAZO_ROSA =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<g fill="none" stroke-width="10" stroke-linejoin="round">' +
      '<path d="M46 60 24 23.3" stroke="#BE185D"/>' +
      '<path d="M18 60 39 25C44 16 39 6 32 6S20 16 25 25" stroke="#EC4899"/>' +
      '<path d="M32.5 37.5 46 60" stroke="#DB2777"/>' +
      "</g></svg>",
  )

export const DISPLAY_THEMES: Record<string, DisplayThemeDefinition> = {
  /** Colores de marca del cliente sobre la base oscura. Es el comportamiento histórico. */
  marca: {
    label: "Colores de marca",
  },

  /** Verde farmacia: el estilo con el que hoy sale Cruz Verde. */
  farmacia: {
    label: "Farmacia",
    header: { from: "#064E3B", to: "#8ED081" },
  },

  /** Azul noche y cian: el estilo con el que hoy sale Casa Martínez. */
  ferreteria: {
    label: "Ferretería",
    header: { from: "#0f172a", to: "#22d3ee" },
  },

  /**
   * Octubre rosa: mes de concientización sobre el cáncer de mama.
   * Fondo rosa claro en toda la pantalla, textos en bordó y el turno
   * que se llama en bordó con número blanco.
   */
  "octubre-rosa": {
    label: "Octubre rosa",
    header: { from: "#9D174D", to: "#DB2777", accent: "#FFFFFF", muted: "#FFFFFF" },
    emblem: { src: LAZO_ROSA, alt: "Lazo rosa" },
    surface: {
      pageBackground: "linear-gradient(to bottom right, #FBCFE8, #F9A8D4, #F472B6)",
      text: "#500724",
      mutedText: "#831843",
      panelBackground: "rgba(255, 255, 255, 0.28)",
      panelBorder: "rgba(255, 255, 255, 0.65)",
      cardBackground: "rgba(255, 255, 255, 0.4)",
      cardBorder: "rgba(255, 255, 255, 0.65)",
      cardShadow: "rgba(157, 23, 77, 0.22)",
      buttonBackground: "rgba(255, 255, 255, 0.88)",
      buttonBorder: "rgba(190, 24, 93, 0.4)",
    },
    tickets: {
      containerBackground: "rgba(255, 255, 255, 0.45)",
      containerBorder: "rgba(255, 255, 255, 0.75)",
      containerShadow: "rgba(157, 23, 77, 0.22)",
      text: "#500724",
      mutedText: "#831843",
      highlightRgb: "190, 24, 93",
      calledLabel: "#831843",
      attendedLabel: "#9D174D",
      hero: {
        frame: "linear-gradient(to bottom right, #DB2777, #BE185D, #9D174D)",
        glow: "rgba(157, 23, 77, 0.4)",
        background: "linear-gradient(to bottom right, #BE185D, #9D174D, #831843)",
        text: "#FFFFFF",
        badgeBackground: "#FFFFFF",
        badgeText: "#BE185D",
        chipBackground: "rgba(255, 255, 255, 0.18)",
        chipBorder: "rgba(255, 255, 255, 0.75)",
      },
      called: {
        frame: "linear-gradient(to bottom right, #EC4899, #DB2777, #BE185D)",
        glow: "rgba(190, 24, 93, 0.2)",
        background: "linear-gradient(to bottom right, #FFFFFF, #FFF5F9, #FDF2F8)",
        text: "#831843",
        badgeBackground: "#DB2777",
        badgeText: "#FFFFFF",
        chipBackground: "#FCE7F3",
        chipBorder: "rgba(190, 24, 93, 0.5)",
      },
      attended: {
        frame: "linear-gradient(to bottom right, rgba(255, 255, 255, 0.9), rgba(255, 255, 255, 0.6))",
        glow: "rgba(157, 23, 77, 0.08)",
        background: "linear-gradient(to bottom right, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.35))",
        text: "#831843",
        badgeBackground: "rgba(131, 24, 67, 0.14)",
        badgeText: "#831843",
        chipBackground: "rgba(255, 255, 255, 0.65)",
        chipBorder: "rgba(157, 23, 77, 0.3)",
      },
    },
  },

  /**
   * Navidad clásica: verde pino, rojo y dorado. Cálida y tradicional.
   * Las decoraciones (guirnaldas, esferas) se dibujan en components/christmas-decorations.tsx.
   */
  "navidad-clasica": {
    label: "Navidad clásica",
    header: { from: "#0B3D2A", to: "#B91C1C", accent: "#FDE9B8", muted: "#F5D58A" },
    surface: {
      pageBackground:
        "radial-gradient(ellipse at 50% 0%, rgba(22, 101, 52, 0.55), transparent 60%), linear-gradient(180deg, #0A2A1C, #06190F)",
      text: "#FFF7E6",
      mutedText: "#F5D58A",
      panelBackground: "rgba(6, 30, 18, 0.72)",
      panelBorder: "rgba(212, 167, 76, 0.55)",
      cardBackground: "rgba(6, 30, 18, 0.72)",
      cardBorder: "rgba(212, 167, 76, 0.55)",
      cardShadow: "rgba(0, 0, 0, 0.55)",
      buttonBackground: "rgba(8, 40, 24, 0.94)",
      buttonBorder: "rgba(212, 167, 76, 0.6)",
    },
    tickets: {
      containerBackground: "rgba(5, 26, 16, 0.78)",
      containerBorder: "rgba(212, 167, 76, 0.5)",
      containerShadow: "rgba(0, 0, 0, 0.5)",
      text: "#FFF7E6",
      mutedText: "#F5D58A",
      highlightRgb: "245, 213, 138",
      calledLabel: "#F5D58A",
      attendedLabel: "#BBF7D0",
      hero: {
        frame: "linear-gradient(135deg, #F5D58A, #D4A74C, #B8862D)",
        glow: "rgba(245, 213, 138, 0.34)",
        background: "linear-gradient(130deg, #FBEFD0, #F3DCA0, #E8C878)",
        text: "#5B0F12",
        badgeBackground: "#B91C1C",
        badgeText: "#FFF7E6",
        chipBackground: "rgba(185, 28, 28, 0.92)",
        chipBorder: "rgba(91, 15, 18, 0.55)",
      },
      called: {
        frame: "linear-gradient(135deg, #D4A74C, #166534)",
        glow: "rgba(212, 167, 76, 0.2)",
        background: "linear-gradient(135deg, #0F4D31, #0A3322)",
        text: "#FFF7E6",
        badgeBackground: "#B91C1C",
        badgeText: "#FFF7E6",
        chipBackground: "rgba(245, 213, 138, 0.14)",
        chipBorder: "rgba(245, 213, 138, 0.55)",
      },
      attended: {
        frame: "linear-gradient(135deg, #2F6B4C, #1B4A34)",
        glow: "rgba(47, 107, 76, 0.1)",
        background: "linear-gradient(135deg, #0C3523, #082818)",
        text: "#D1FAE5",
        badgeBackground: "rgba(245, 213, 138, 0.16)",
        badgeText: "#F5D58A",
        chipBackground: "rgba(245, 213, 138, 0.08)",
        chipBorder: "rgba(245, 213, 138, 0.25)",
      },
    },
  },

  /**
   * Navidad premium oro: bordó profundo con dorado. Sobria y elegante.
   */
  "navidad-oro": {
    label: "Navidad premium oro",
    header: { from: "#3B0A12", to: "#B8862D", accent: "#FFE9B0", muted: "#EBCB7F" },
    surface: {
      pageBackground:
        "radial-gradient(ellipse at 50% 0%, rgba(122, 20, 32, 0.6), transparent 62%), linear-gradient(180deg, #2A0910, #14040A)",
      text: "#FFF4DC",
      mutedText: "#EBCB7F",
      panelBackground: "rgba(32, 8, 14, 0.74)",
      panelBorder: "rgba(226, 183, 90, 0.6)",
      cardBackground: "rgba(32, 8, 14, 0.74)",
      cardBorder: "rgba(226, 183, 90, 0.6)",
      cardShadow: "rgba(0, 0, 0, 0.6)",
      buttonBackground: "rgba(44, 10, 18, 0.95)",
      buttonBorder: "rgba(226, 183, 90, 0.65)",
    },
    tickets: {
      containerBackground: "rgba(24, 6, 11, 0.8)",
      containerBorder: "rgba(226, 183, 90, 0.55)",
      containerShadow: "rgba(0, 0, 0, 0.55)",
      text: "#FFF4DC",
      mutedText: "#EBCB7F",
      highlightRgb: "235, 203, 127",
      calledLabel: "#EBCB7F",
      attendedLabel: "#F3D9A0",
      hero: {
        frame: "linear-gradient(135deg, #FFE9B0, #E2B75A, #B8862D)",
        glow: "rgba(235, 203, 127, 0.38)",
        background: "linear-gradient(130deg, #FBEBC3, #EFCF86, #DDB562)",
        text: "#4A0D16",
        badgeBackground: "#7A1420",
        badgeText: "#FFE9B0",
        chipBackground: "rgba(122, 20, 32, 0.92)",
        chipBorder: "rgba(74, 13, 22, 0.55)",
      },
      called: {
        frame: "linear-gradient(135deg, #E2B75A, #7A1420)",
        glow: "rgba(226, 183, 90, 0.22)",
        background: "linear-gradient(135deg, #4A0F1B, #2E0912)",
        text: "#FFF4DC",
        badgeBackground: "#E2B75A",
        badgeText: "#3B0A12",
        chipBackground: "rgba(235, 203, 127, 0.14)",
        chipBorder: "rgba(235, 203, 127, 0.55)",
      },
      attended: {
        frame: "linear-gradient(135deg, #6E4A2B, #4A3020)",
        glow: "rgba(110, 74, 43, 0.1)",
        background: "linear-gradient(135deg, #2B0F13, #1C080C)",
        text: "#F3D9A0",
        badgeBackground: "rgba(235, 203, 127, 0.16)",
        badgeText: "#EBCB7F",
        chipBackground: "rgba(235, 203, 127, 0.08)",
        chipBorder: "rgba(235, 203, 127, 0.25)",
      },
    },
  },

  /** Halloween: estética temporal sin afectar la lógica de atención. */
  halloween: {
    label: "Halloween",
    header: { from: "#241039", to: "#EA580C", accent: "#FFF7ED", muted: "#FED7AA" },
    surface: {
      pageBackground: "linear-gradient(180deg, rgba(10, 6, 20, 0.12), rgba(10, 6, 20, 0.35)), url('/themes/halloween/display-background.webp') center center / cover no-repeat, #090611",
      text: "#FFF7ED",
      mutedText: "#E9D5FF",
      panelBackground: "rgba(26, 13, 42, 0.70)",
      panelBorder: "rgba(249, 115, 22, 0.55)",
      cardBackground: "rgba(30, 17, 48, 0.72)",
      cardBorder: "rgba(192, 132, 252, 0.45)",
      cardShadow: "rgba(0, 0, 0, 0.55)",
      buttonBackground: "rgba(40, 22, 57, 0.94)",
      buttonBorder: "rgba(249, 115, 22, 0.55)",
    },
    tickets: {
      containerBackground: "rgba(20, 11, 34, 0.78)",
      containerBorder: "rgba(249, 115, 22, 0.45)",
      containerShadow: "rgba(0, 0, 0, 0.48)",
      text: "#FFF7ED",
      mutedText: "#DDD6FE",
      highlightRgb: "249, 115, 22",
      calledLabel: "#FDBA74",
      attendedLabel: "#E9D5FF",
      hero: {
        frame: "linear-gradient(135deg, #FB923C, #F97316, #A855F7)",
        glow: "rgba(249, 115, 22, 0.37)",
        background: "linear-gradient(130deg, #3B155B, #250D3A, #180B29)",
        text: "#FFFFFF",
        badgeBackground: "#F97316",
        badgeText: "#170A24",
        chipBackground: "rgba(249, 115, 22, 0.20)",
        chipBorder: "rgba(253, 186, 116, 0.80)",
      },
      called: {
        frame: "linear-gradient(135deg, #C084FC, #FB923C)",
        glow: "rgba(168, 85, 247, 0.22)",
        background: "linear-gradient(135deg, #2F1845, #1F1131)",
        text: "#FFF7ED",
        badgeBackground: "#A855F7",
        badgeText: "#FFFFFF",
        chipBackground: "rgba(192, 132, 252, 0.15)",
        chipBorder: "rgba(192, 132, 252, 0.55)",
      },
      attended: {
        frame: "linear-gradient(135deg, #6B517C, #4A345C)",
        glow: "rgba(107, 81, 124, 0.10)",
        background: "linear-gradient(135deg, #24192E, #1A1225)",
        text: "#E9D5FF",
        badgeBackground: "rgba(192, 132, 252, 0.16)",
        badgeText: "#E9D5FF",
        chipBackground: "rgba(192, 132, 252, 0.1)",
        chipBorder: "rgba(192, 132, 252, 0.25)",
      },
    },
  },
}

export type DisplayThemeStyles = {
  page?: CSSProperties
  panel?: CSSProperties
  card?: CSSProperties
  cardInner?: CSSProperties
  text?: CSSProperties
  mutedText?: CSSProperties
  button?: CSSProperties
}

export type DisplayTicketCardStyles = {
  frame: CSSProperties
  glow: CSSProperties
  body: CSSProperties
  badge: CSSProperties
  number: CSSProperties
  service: CSSProperties
  puestoLabel: CSSProperties
  puestoValue: CSSProperties
}

export type DisplayTicketStyles = {
  container: CSSProperties
  pulse: CSSProperties
  wave: CSSProperties
  calledLabel: CSSProperties
  attendedLabel: CSSProperties
  empty: CSSProperties
  emptyText: CSSProperties
  hero: DisplayTicketCardStyles
  called: DisplayTicketCardStyles
  attended: DisplayTicketCardStyles
}

export type ResolvedDisplayTheme = {
  id: string
  label: string
  header?: DisplayThemeHeader
  emblem?: DisplayThemeEmblem
  /** Estilos por zona. Vacío cuando el tema usa la base oscura: no pisa nada. */
  styles: DisplayThemeStyles
  /** Estilos de los tickets. Sin definir cuando el tema usa los colores de siempre. */
  tickets?: DisplayTicketStyles
}

function buildStyles(surface?: DisplayThemeSurface): DisplayThemeStyles {
  if (!surface) return {}
  return {
    page: { background: surface.pageBackground, color: surface.text },
    panel: { background: surface.panelBackground, borderColor: surface.panelBorder },
    card: {
      background: surface.cardBackground,
      borderColor: surface.cardBorder,
      ...(surface.cardShadow ? { boxShadow: `0 24px 60px ${surface.cardShadow}` } : {}),
    },
    cardInner: { background: "transparent", borderColor: surface.cardBorder },
    text: { color: surface.text },
    mutedText: { color: surface.mutedText },
    button: {
      background: surface.buttonBackground,
      borderColor: surface.buttonBorder,
      color: surface.text,
      "--tw-ring-color": surface.mutedText,
    } as CSSProperties,
  }
}

/**
 * El aro y la sombra de Tailwind se combinan en una sola propiedad box-shadow.
 * Por eso acá se cambian sus variables y no `boxShadow`: así el aro que aparece
 * al llamar un turno se sigue viendo.
 */
function ringAndShadow(ringColor: string, shadow: string): CSSProperties {
  return { "--tw-ring-color": ringColor, "--tw-shadow": shadow } as CSSProperties
}

function buildTicketCard(palette: DisplayTicketPalette, highlightRgb: string): DisplayTicketCardStyles {
  return {
    frame: {
      background: palette.frame,
      ...ringAndShadow(`rgba(${highlightRgb}, 0.85)`, `0 18px 40px ${palette.glow}`),
    },
    glow: { background: palette.glow },
    body: {
      background: palette.background,
      color: palette.text,
      boxShadow: `0 14px 30px ${palette.glow}`,
    },
    badge: {
      background: palette.badgeBackground,
      color: palette.badgeText,
      boxShadow: `0 10px 22px ${palette.glow}`,
    },
    number: { color: palette.text, filter: `drop-shadow(0 6px 18px ${palette.glow})` },
    service: { color: palette.text, opacity: 0.9 },
    puestoLabel: { color: palette.text, opacity: 0.8 },
    puestoValue: {
      background: palette.chipBackground,
      borderColor: palette.chipBorder,
      color: palette.text,
      boxShadow: `0 10px 22px ${palette.glow}`,
    },
  }
}

function buildTicketStyles(tickets?: DisplayThemeTickets): DisplayTicketStyles | undefined {
  if (!tickets) return undefined
  const rgb = tickets.highlightRgb
  return {
    container: {
      background: tickets.containerBackground,
      borderColor: tickets.containerBorder,
      color: tickets.text,
      "--tw-ring-color": `rgba(${rgb}, 0.6)`,
      ...(tickets.containerShadow ? { "--tw-shadow": `0 24px 60px ${tickets.containerShadow}` } : {}),
    } as CSSProperties,
    pulse: {
      background: `linear-gradient(to bottom right, rgba(${rgb}, 0.15), rgba(${rgb}, 0.08), rgba(${rgb}, 0.15))`,
    },
    wave: { borderColor: `rgba(${rgb}, 0.45)` },
    calledLabel: { color: tickets.calledLabel },
    attendedLabel: { color: tickets.attendedLabel },
    empty: {
      background: "rgba(255, 255, 255, 0.05)",
      borderColor: tickets.containerBorder,
      color: tickets.mutedText,
    },
    emptyText: { color: tickets.text },
    hero: buildTicketCard(tickets.hero, rgb),
    called: buildTicketCard(tickets.called, rgb),
    attended: buildTicketCard(tickets.attended, rgb),
  }
}

/** Devuelve el tema para un valor de `signageTheme`. Nunca falla: lo desconocido cae en "marca". */
export function resolveDisplayTheme(value: string | null | undefined): ResolvedDisplayTheme {
  const requested = String(value ?? "").trim().toLowerCase()
  const id = Object.prototype.hasOwnProperty.call(DISPLAY_THEMES, requested)
    ? requested
    : FALLBACK_DISPLAY_THEME_ID
  const definition = DISPLAY_THEMES[id]
  return {
    id,
    label: definition.label,
    header: definition.header,
    emblem: definition.emblem,
    styles: buildStyles(definition.surface),
    tickets: buildTicketStyles(definition.tickets),
  }
}

/** Lista para armar el selector de temas en Administración. */
export const DISPLAY_THEME_OPTIONS = Object.entries(DISPLAY_THEMES).map(([id, definition]) => ({
  id,
  label: definition.label,
}))
