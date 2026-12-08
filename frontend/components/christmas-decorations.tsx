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

/** Capa delantera: solo los regalos de las esquinas de abajo (chicos y sin interacción, no tapan la lista). */
const FRONT_LAYER: CSSProperties = { ...LAYER_CONTAINMENT, zIndex: 2 }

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
 * Decoración exclusivamente visual (imágenes en /themes/navidad). Nunca intercepta interacciones.
 * Montar solo cuando el tema resuelto sea navideño.
 */
export function ChristmasDecorations({ variant }: { variant: ChristmasVariant }) {
  const corner = `/themes/navidad/${variant}-esquina.svg`
  const foot = `/themes/navidad/${variant}-pie.svg`
  return (
    <>
      <div className={styles.layer} style={LAYER_CONTAINMENT} aria-hidden="true" data-testid="christmas-decorations">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={corner} alt="" className={`${styles.corner} ${styles.cornerLeft}`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={corner} alt="" className={`${styles.corner} ${styles.cornerRight}`} />
        {SPARKLES.map((s, i) => (
          <span key={i} className={styles.sparkle} style={{ left: s.left, top: s.top, animationDelay: s.delay }} />
        ))}
      </div>
      <div className={styles.layer} style={FRONT_LAYER} aria-hidden="true" data-testid="christmas-decorations-front">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={foot} alt="" className={`${styles.foot} ${styles.footLeft}`} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={foot} alt="" className={`${styles.foot} ${styles.footRight}`} />
      </div>
    </>
  )
}
