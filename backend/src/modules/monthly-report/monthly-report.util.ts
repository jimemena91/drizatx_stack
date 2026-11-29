/**
 * Argentina (Mendoza) es UTC-3 todo el año (sin horario de verano),
 * así que el mes calendario local se resuelve con un corrimiento fijo.
 */
const OFFSET_HOURS = 3;
const MONTHS_ES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
];

export const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Mes anterior a `now`, en hora de Mendoza, con formato YYYY-MM. */
export function previousMonth(now: Date): string {
  const local = new Date(now.getTime() - OFFSET_HOURS * 3600_000);
  let year = local.getUTCFullYear();
  let month = local.getUTCMonth(); // 0-11 → el mes anterior es este índice (1-12)
  if (month === 0) {
    month = 12;
    year -= 1;
  }
  return `${year}-${String(month).padStart(2, '0')}`;
}

/** Inicio y fin (UTC, ISO) del mes calendario local indicado. */
export function monthRange(month: string): { from: string; to: string; label: string } {
  const match = MONTH_PATTERN.exec(month);
  if (!match) throw new Error(`Mes inválido: ${month} (usar YYYY-MM)`);
  const year = Number(match[1]);
  const idx = Number(match[2]) - 1;
  const start = Date.UTC(year, idx, 1, OFFSET_HOURS);
  const nextStart = Date.UTC(year, idx + 1, 1, OFFSET_HOURS);
  return {
    from: new Date(start).toISOString(),
    to: new Date(nextStart - 1).toISOString(),
    label: `${MONTHS_ES[idx]} de ${year}`,
  };
}

/** 125 → "2 min 5 s", 3700 → "1 h 1 min", null → "—". */
export function formatDuration(sec: number | null | undefined): string {
  if (sec == null || !Number.isFinite(sec)) return '—';
  const total = Math.round(sec);
  if (total < 60) return `${total} s`;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${m} min`;
  return s > 0 ? `${m} min ${s} s` : `${m} min`;
}

export function parseRecipients(raw: string | undefined | null): string[] {
  return (raw ?? '')
    .split(/[,;\s]+/)
    .map((item) => item.trim())
    .filter((item) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(item));
}
