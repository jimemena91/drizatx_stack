import { NextResponse } from "next/server"

/**
 * Manifest propio de cada turno: al "Agregar a pantalla de inicio" (necesario en iPhone
 * para recibir avisos) la app abre directo el seguimiento de ESE turno.
 */
export async function GET(_req: Request, { params }: { params: { token: string } }) {
  const token = params.token
  if (!/^[0-9a-z]+\.[A-Za-z0-9_-]{10,64}$/.test(token)) {
    return new NextResponse("Not found", { status: 404 })
  }
  const base = `/seguimiento/${token}`
  return NextResponse.json(
    {
      name: "Mi turno",
      short_name: "Mi turno",
      start_url: base,
      scope: "/seguimiento/",
      display: "standalone",
      background_color: "#f8fafc",
      theme_color: "#4f46e5",
      icons: [
        { src: "/icons/drizatx-icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icons/drizatx-icon-512.png", sizes: "512x512", type: "image/png" },
      ],
    },
    { headers: { "Content-Type": "application/manifest+json", "Cache-Control": "no-store" } },
  )
}
