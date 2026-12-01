"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { useParams } from "next/navigation"

type TrackingStatus =
  | "WAITING"
  | "CALLED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CANCELLED"
  | "ABSENT"
  | "DAILY_CLOSED"

type Tracking = {
  number: string
  serviceName: string | null
  status: TrackingStatus
  ahead: number | null
  station: string | null
  issuedAt: string
  calledAt: string | null
  updatedAt: string
}

const POLL_MS = 8000

type View = { tone: "wait" | "go" | "info" | "alert"; title: string; detail: string }

function describe(t: Tracking): View {
  switch (t.status) {
    case "WAITING": {
      const ahead = t.ahead ?? 0
      if (ahead === 0) {
        return { tone: "wait", title: "Sos el próximo", detail: "Acercate a la zona de atención y esté atento a la pantalla." }
      }
      return {
        tone: "wait",
        title: ahead === 1 ? "Falta 1 turno antes que el tuyo" : `Faltan ${ahead} turnos antes que el tuyo`,
        detail: "Podés esperar donde quieras. Esta página se actualiza sola y te avisamos cuando te llamen.",
      }
    }
    case "CALLED":
      return {
        tone: "go",
        title: "¡Es tu turno!",
        detail: t.station ? `Pasá por ${t.station}.` : "Acercate a atención.",
      }
    case "IN_PROGRESS":
      return { tone: "info", title: "Te están atendiendo", detail: t.station ? `Puesto: ${t.station}.` : "" }
    case "COMPLETED":
      return { tone: "info", title: "Atención finalizada", detail: "¡Gracias por tu visita!" }
    case "ABSENT":
      return {
        tone: "alert",
        title: "Te llamamos y no te encontramos",
        detail: "Acercate al personal para que te vuelvan a ubicar en la fila.",
      }
    default:
      return { tone: "info", title: "Este turno ya no está activo", detail: "Si necesitás atención, retirá un número nuevo en el terminal." }
  }
}

const TONE: Record<View["tone"], string> = {
  wait: "bg-indigo-600",
  go: "bg-emerald-600",
  info: "bg-slate-700",
  alert: "bg-amber-600",
}


function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4)
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

type PushState = "hidden" | "ios-install" | "idle" | "working" | "on" | "denied" | "error"

const flagKey = (token: string) => `seguimiento-push:${token}`
const readFlag = (token: string) => {
  try {
    return localStorage.getItem(flagKey(token)) === "1"
  } catch {
    return false
  }
}
const writeFlag = (token: string, on: boolean) => {
  try {
    if (on) localStorage.setItem(flagKey(token), "1")
    else localStorage.removeItem(flagKey(token))
  } catch {
    /* sin storage: solo se pierde el recordatorio de "ya activado" */
  }
}

/** Avisos push: llegan con el celular bloqueado o usando otra app. */
function PushAlerts({ token }: { token: string }) {
  const [state, setState] = useState<PushState>("hidden")
  const keyRef = useRef<string | null>(null)
  const [errorDetail, setErrorDetail] = useState("")

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const ua = navigator.userAgent
        const isIos = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
        const standalone =
          window.matchMedia?.("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true
        const supported = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window

        const res = await fetch("/api/track-push/key", { cache: "no-store" })
        const cfg = res.ok ? ((await res.json()) as { enabled: boolean; publicKey: string | null }) : null
        if (cancelled || !cfg?.enabled || !cfg.publicKey) return
        keyRef.current = cfg.publicKey

        if (!supported) {
          if (isIos && !standalone) setState("ios-install")
          return
        }
        if (Notification.permission === "denied") {
          setState("denied")
          return
        }
        const reg = await navigator.serviceWorker.register("/seguimiento/sw.js", { scope: "/seguimiento/" })
        const existing = await reg.pushManager.getSubscription()
        if (!cancelled) setState(existing && Notification.permission === "granted" && readFlag(token) ? "on" : "idle")
      } catch {
        if (!cancelled) setState("hidden")
      }
    })()
    return () => {
      cancelled = true
    }
  }, [token])

  const enable = async () => {
    setState("working")
    setErrorDetail("")
    let step = "permiso"
    try {
      const permission = await Notification.requestPermission()
      if (permission !== "granted") {
        setState(permission === "denied" ? "denied" : "idle")
        return
      }
      step = "service-worker"
      const reg = await navigator.serviceWorker.ready
      step = "registro-push"
      const sub =
        (await reg.pushManager.getSubscription()) ??
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(keyRef.current ?? "") as BufferSource,
        }))
      step = "servidor"
      const res = await fetch(`/api/track-push/${encodeURIComponent(token)}/subscribe`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      writeFlag(token, true)
      setState("on")
    } catch (e) {
      const err = e as { name?: string; message?: string }
      setErrorDetail(`${step}: ${err?.name ?? "error"} ${String(err?.message ?? "").slice(0, 80)}`.trim())
      setState("error")
    }
  }

  const disable = async () => {
    try {
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) {
        await fetch(`/api/track-push/${encodeURIComponent(token)}/unsubscribe`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint: sub.endpoint }),
        })
      }
    } catch {
      /* si falla, igual dejamos de mostrarlo como activo */
    }
    writeFlag(token, false)
    setState("idle")
  }

  if (state === "hidden") return null

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 text-center space-y-2" data-testid="push-alerts">
      {state === "ios-install" && (
        <p className="text-sm text-slate-600">
          Para recibir avisos en iPhone: tocá <strong>Compartir</strong> y luego <strong>Agregar a pantalla de inicio</strong>.
          Abrí el turno desde ese ícono y activá los avisos.
        </p>
      )}
      {(state === "idle" || state === "working" || state === "error") && (
        <>
          <button
            type="button"
            onClick={enable}
            disabled={state === "working"}
            className="w-full rounded-lg bg-indigo-600 px-4 py-3 font-medium text-white disabled:opacity-60"
          >
            {state === "working" ? "Activando…" : "🔔 Avisarme cuando falten pocos turnos"}
          </button>
          <p className="text-xs text-slate-500">
            Te mandamos una notificación aunque tengas el celular bloqueado o estés usando otra app.
          </p>
          {state === "error" && (
            <p className="text-xs text-amber-700">
              No pudimos activar los avisos. Probá de nuevo.
              {errorDetail && <span className="block break-all text-[10px] text-slate-400">({errorDetail})</span>}
            </p>
          )}
        </>
      )}
      {state === "on" && (
        <>
          <p className="text-sm font-medium text-emerald-700">✓ Avisos activados</p>
          <p className="text-xs text-slate-500">Te avisamos cuando falten pocos turnos y cuando te llamen.</p>
          <button type="button" onClick={disable} className="text-xs text-slate-500 underline">
            Desactivar
          </button>
        </>
      )}
      {state === "denied" && (
        <p className="text-sm text-slate-600">
          Las notificaciones están bloqueadas para este sitio. Podés habilitarlas desde los ajustes del navegador.
        </p>
      )}
    </div>
  )
}

export default function SeguimientoPage() {
  const params = useParams<{ token: string }>()
  const token = params?.token
  const [data, setData] = useState<Tracking | null>(null)
  const [error, setError] = useState<"not-found" | "network" | null>(null)
  const lastStatus = useRef<TrackingStatus | null>(null)

  const load = useCallback(async () => {
    if (!token) return
    try {
      const res = await fetch(`/api/track/${encodeURIComponent(token)}`, { cache: "no-store" })
      if (res.status === 404) {
        setError("not-found")
        return
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const next = (await res.json()) as Tracking
      setData(next)
      setError(null)

      // Aviso en el celular cuando lo llaman
      if (next.status === "CALLED" && lastStatus.current !== "CALLED") {
        try {
          navigator.vibrate?.([300, 150, 300, 150, 600])
        } catch {
          /* no soportado */
        }
      }
      lastStatus.current = next.status
    } catch {
      setError((prev) => prev ?? "network")
    }
  }, [token])

  useEffect(() => {
    void load()
    const id = setInterval(() => void load(), POLL_MS)
    const onVisible = () => document.visibilityState === "visible" && void load()
    document.addEventListener("visibilitychange", onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener("visibilitychange", onVisible)
    }
  }, [load])

  useEffect(() => {
    if (!token) return
    // Manifest de este turno (para agregarlo a la pantalla de inicio y abrir directo acá).
    document.querySelectorAll('link[rel="manifest"]').forEach((el) => el.remove())
    const link = document.createElement("link")
    link.rel = "manifest"
    link.href = `/seguimiento/${encodeURIComponent(token)}/manifest`
    document.head.appendChild(link)
    return () => link.remove()
  }, [token])

  useEffect(() => {
    if (!data) return
    document.title = data.status === "CALLED" ? `¡Es tu turno! ${data.number}` : `Turno ${data.number}`
  }, [data])

  if (error === "not-found") {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <div className="max-w-sm text-center space-y-2">
          <h1 className="text-xl font-semibold text-slate-900">Seguimiento no disponible</h1>
          <p className="text-slate-600">
            Este enlace venció o no es válido. Si necesitás atención, retirá un número en el terminal.
          </p>
        </div>
      </main>
    )
  }

  if (!data) {
    return (
      <main className="min-h-screen flex items-center justify-center p-6 bg-slate-50">
        <p className="text-slate-600">{error === "network" ? "Sin conexión. Reintentando…" : "Cargando tu turno…"}</p>
      </main>
    )
  }

  const view = describe(data)

  return (
    <main className="min-h-screen bg-slate-50 flex flex-col items-center p-4">
      <div className="w-full max-w-sm space-y-4 pt-6">
        <div className="text-center">
          <p className="text-sm text-slate-500">Tu número de turno</p>
          <p className="text-6xl font-bold tracking-tight text-slate-900">{data.number}</p>
          {data.serviceName && <p className="text-slate-600 mt-1">{data.serviceName}</p>}
        </div>

        <section
          aria-live="polite"
          className={`rounded-2xl p-6 text-white text-center shadow-lg ${TONE[view.tone]}`}
        >
          <h1 className="text-2xl font-semibold">{view.title}</h1>
          {view.detail && <p className="mt-2 text-white/90">{view.detail}</p>}
        </section>

        {token && data.status === "WAITING" && <PushAlerts token={token} />}

        {error === "network" && (
          <p className="text-center text-sm text-amber-700">Sin conexión. Mostramos el último estado conocido.</p>
        )}
        <p className="text-center text-xs text-slate-400">
          Actualizado {new Date(data.updatedAt).toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" })}
        </p>
      </div>
    </main>
  )
}
