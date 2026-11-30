import { formatDuration } from './monthly-report.util';

export interface MonthlyReportData {
  businessName: string;
  monthLabel: string;
  totals: {
    total: number;
    attended: number;
    /** null si el reporte de este entorno no distingue ausentes: se muestra "—" en vez de un 0 falso. */
    absent: number | null;
    cancelled: number;
  };
  tmeSec: number | null;
  tmaSec: number | null;
  services: Array<{ serviceName: string; productiveAttentions: number; avgWaitSec: number | null }>;
  operators: Array<{ name: string; position: string | null; productiveAttentions: number; avgHandleSec: number | null }>;
  /** Mes anterior al informado (para comparar), si hay datos. */
  previous?: { attended: number; tmeSec: number | null } | null;
}

const esc = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const num = (n: number) => n.toLocaleString('es-AR');

function variation(current: number, previous: number | undefined): string {
  if (previous == null || previous <= 0) return '';
  const pct = ((current - previous) / previous) * 100;
  const sign = pct > 0 ? '+' : '';
  return `${sign}${pct.toFixed(1).replace('.', ',')}% vs. mes anterior`;
}

export function renderMonthlyEmail(data: MonthlyReportData): { subject: string; html: string; text: string } {
  const absent = data.totals.absent;
  const absentPct =
    absent != null && data.totals.total > 0 ? ((absent / data.totals.total) * 100).toFixed(1).replace('.', ',') : null;
  const attendedVar = variation(data.totals.attended, data.previous?.attended);

  const subject = `Resumen de ${data.monthLabel} · ${data.businessName}`;

  const kpi = (label: string, value: string, hint = '') =>
    `<td style="padding:12px 16px;border:1px solid #e5e7eb;border-radius:8px;text-align:center;">
      <div style="font-size:12px;color:#6b7280;">${esc(label)}</div>
      <div style="font-size:22px;font-weight:700;color:#111827;">${esc(value)}</div>
      ${hint ? `<div style="font-size:11px;color:#6b7280;">${esc(hint)}</div>` : ''}
    </td>`;

  const rows = (items: string[][]) =>
    items
      .map(
        (cols) =>
          `<tr>${cols
            .map((c, i) => `<td style="padding:6px 8px;border-bottom:1px solid #f3f4f6;${i > 0 ? 'text-align:right;' : ''}">${esc(c)}</td>`)
            .join('')}</tr>`,
      )
      .join('');

  const table = (head: string[], body: string[][]) =>
    body.length === 0
      ? '<p style="color:#6b7280;">Sin movimientos en el mes.</p>'
      : `<table style="width:100%;border-collapse:collapse;font-size:14px;">
          <thead><tr>${head
            .map((h, i) => `<th style="padding:6px 8px;border-bottom:2px solid #e5e7eb;${i > 0 ? 'text-align:right;' : 'text-align:left;'}">${esc(h)}</th>`)
            .join('')}</tr></thead>
          <tbody>${rows(body)}</tbody>
        </table>`;

  const html = `<!doctype html>
<html lang="es"><body style="margin:0;background:#f9fafb;font-family:Arial,Helvetica,sans-serif;color:#111827;">
<div style="max-width:640px;margin:0 auto;padding:24px;">
  <h1 style="font-size:20px;margin:0 0 4px;">Resumen de ${esc(data.monthLabel)}</h1>
  <p style="margin:0 0 20px;color:#6b7280;">${esc(data.businessName)}</p>
  <table style="width:100%;border-collapse:separate;border-spacing:8px;"><tr>
    ${kpi('Personas atendidas', num(data.totals.attended), attendedVar)}
    ${kpi('Espera promedio', formatDuration(data.tmeSec), data.previous?.tmeSec != null ? `Mes anterior: ${formatDuration(data.previous.tmeSec)}` : '')}
    ${kpi('Atención promedio', formatDuration(data.tmaSec))}
  </tr><tr>
    ${kpi('Turnos emitidos', num(data.totals.total))}
    ${kpi('Ausentes', absent != null ? num(absent) : '—', absentPct != null ? `${absentPct}% de los turnos` : '')}
    ${kpi('Cancelados', num(data.totals.cancelled))}
  </tr></table>
  <h2 style="font-size:16px;margin:24px 0 8px;">Por servicio</h2>
  ${table(['Servicio', 'Atendidos', 'Espera prom.'], data.services.map((s) => [s.serviceName, num(s.productiveAttentions), formatDuration(s.avgWaitSec)]))}
  <h2 style="font-size:16px;margin:24px 0 8px;">Por operador</h2>
  ${table(['Operador', 'Atendidos', 'Atención prom.'], data.operators.map((o) => [o.position ? `${o.name} (${o.position})` : o.name, num(o.productiveAttentions), formatDuration(o.avgHandleSec)]))}
  <p style="margin-top:24px;font-size:12px;color:#6b7280;">Adjuntamos el detalle completo en Excel. Este resumen se envía automáticamente el primer día de cada mes.</p>
</div></body></html>`;

  const lines = [
    `Resumen de ${data.monthLabel} · ${data.businessName}`,
    '',
    `Personas atendidas: ${num(data.totals.attended)}${attendedVar ? ` (${attendedVar})` : ''}`,
    `Espera promedio: ${formatDuration(data.tmeSec)}`,
    `Atención promedio: ${formatDuration(data.tmaSec)}`,
    `Turnos emitidos: ${num(data.totals.total)} · Ausentes: ${absent != null ? `${num(absent)} (${absentPct}%)` : '—'} · Cancelados: ${num(data.totals.cancelled)}`,
    '',
    'Por servicio:',
    ...data.services.map((s) => `- ${s.serviceName}: ${num(s.productiveAttentions)} atendidos, espera ${formatDuration(s.avgWaitSec)}`),
    '',
    'Por operador:',
    ...data.operators.map((o) => `- ${o.name}: ${num(o.productiveAttentions)} atendidos`),
  ];

  return { subject, html, text: lines.join('\n') };
}
