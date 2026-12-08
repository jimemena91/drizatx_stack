import type { CSSProperties } from "react"
import styles from "./christmas-decorations.module.css"

/**
 * Contención crítica en línea (no depende del CSS module): la capa está fuera del flujo,
 * recortada, detrás del contenido y sin interacción. Así, aunque se edite o se quite el CSS
 * de la decoración, nunca puede empujar, tapar ni desplazar el contenido (tickets/publicidades).
 */
const LAYER_CONTAINMENT: CSSProperties = {
  position: "absolute",
  inset: 0,
  overflow: "hidden",
  pointerEvents: "none",
  zIndex: 0,
  contain: "layout paint",
}

export type ChristmasVariant = "clasica" | "oro"

/** Id de tema de display -> variante de decoración. `null` si el tema no es navideño. */
export function christmasVariantFor(themeId: string): ChristmasVariant | null {
  if (themeId === "navidad-clasica") return "clasica"
  if (themeId === "navidad-oro") return "oro"
  return null
}

const SPARKLES = [
  { left: "12%", top: "30%", delay: "0s" },
  { left: "27%", top: "72%", delay: "-1.2s" },
  { left: "44%", top: "18%", delay: "-2.4s" },
  { left: "58%", top: "84%", delay: "-0.6s" },
  { left: "73%", top: "26%", delay: "-3.1s" },
  { left: "88%", top: "62%", delay: "-1.8s" },
  { left: "6%", top: "56%", delay: "-2.9s" },
  { left: "94%", top: "36%", delay: "-0.3s" },
]

/**
 * Fondo navideño de display: imagen a pantalla completa (/themes/navidad/<variante>-display.webp)
 * con destellos suaves encima. Exclusivamente visual: va detrás del contenido y nunca intercepta interacciones.
 * Montar solo cuando el tema resuelto sea navideño.
 */
export function ChristmasDecorations({ variant }: { variant: ChristmasVariant }) {
  return (
    <div className={styles.layer} style={LAYER_CONTAINMENT} aria-hidden="true" data-testid="christmas-decorations">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/themes/navidad/${variant}-display.webp`} alt="" className={styles.bg} />
      {SPARKLES.map((s, i) => (
        <span key={i} className={styles.sparkle} style={{ left: s.left, top: s.top, animationDelay: s.delay }} />
      ))}
    </div>
  )
}
