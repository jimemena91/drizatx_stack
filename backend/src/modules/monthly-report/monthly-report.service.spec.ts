import { BadRequestException } from '@nestjs/common';

import { MonthlyReportService } from './monthly-report.service';
import { renderMonthlyEmail } from './monthly-report.render';

const summary = (attended: number, tme: number | null = 300) => ({
  totals: { total: attended + 10, attended, absent: 6, cancelled: 4 },
  kpis: { tmeSec: tme, tmaSec: 240 },
  operators: [
    { name: 'Ana <script>', position: 'Caja 1', productiveAttentions: 70, avgHandleSec: 200 },
    { name: 'Inactiva', position: null, productiveAttentions: 0, avgHandleSec: null },
  ],
});

const build = (over: { send?: jest.Mock; excel?: jest.Mock } = {}) => {
  const reports: any = {
    summary: jest.fn().mockImplementation(async (q: any) => (q.from.startsWith('2026-10') ? summary(80, 400) : summary(100))),
    serviceMetrics: jest.fn().mockResolvedValue([{ serviceName: 'Caja', productiveAttentions: 100, avgWaitSec: 300 }]),
  };
  const excel: any = {
    build: over.excel ?? jest.fn().mockResolvedValue({ workbook: { xlsx: { writeBuffer: async () => new Uint8Array([1, 2]) } }, filename: 'r.xlsx' }),
  };
  const mailer: any = { send: over.send ?? jest.fn().mockResolvedValue(undefined) };
  return { service: new MonthlyReportService(reports, excel, mailer), reports, excel, mailer };
};

describe('MonthlyReportService', () => {
  afterEach(() => {
    delete process.env.MONTHLY_REPORT_TO;
  });

  it('envía el mes anterior con Excel adjunto a los destinatarios configurados', async () => {
    process.env.MONTHLY_REPORT_TO = 'dueno@x.com';
    const { service, mailer } = build();
    const res = await service.run({ now: new Date('2026-12-01T11:00:00Z') });
    expect(res).toMatchObject({ month: '2026-11', sent: true, recipients: ['dueno@x.com'], attachmentIncluded: true });
    const msg = mailer.send.mock.calls[0][0];
    expect(msg.subject).toContain('noviembre de 2026');
    expect(msg.attachments).toHaveLength(1);
  });

  it('dryRun no envía y devuelve el HTML', async () => {
    const { service, mailer } = build();
    const res = await service.run({ month: '2026-11', dryRun: true });
    expect(mailer.send).not.toHaveBeenCalled();
    expect(res.html).toContain('Personas atendidas');
  });

  it('sin destinatarios falla antes de enviar', async () => {
    const { service, mailer } = build();
    await expect(service.run({ month: '2026-11' })).rejects.toBeInstanceOf(BadRequestException);
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it('si el Excel falla igual manda el mail, sin adjunto', async () => {
    const { service, mailer } = build({ excel: jest.fn().mockRejectedValue(new Error('boom')) });
    const res = await service.run({ month: '2026-11', to: ['a@x.com'] });
    expect(res.attachmentIncluded).toBe(false);
    expect(mailer.send.mock.calls[0][0].attachments).toBeUndefined();
  });

  it('si el resumen no trae ausentes muestra "—" y no un 0 falso', async () => {
    const { service, reports } = build();
    reports.summary.mockResolvedValue({ ...summary(100), totals: { total: 110, attended: 100, cancelled: 4 } });
    const { html, text } = renderMonthlyEmail(await service.buildData('2026-11'));
    expect(html).toMatch(/Ausentes<\/div>\s*<div[^>]*>—</);
    expect(text).toContain('Ausentes: —');
  });

  it('mes inválido → 400', async () => {
    const { service } = build();
    await expect(service.run({ month: '2026-99', dryRun: true })).rejects.toBeInstanceOf(BadRequestException);
  });

  it('compara con el mes anterior y escapa HTML; omite operadores sin atenciones', async () => {
    const { service } = build();
    const { html } = renderMonthlyEmail(await service.buildData('2026-11'));
    expect(html).toContain('+25,0% vs. mes anterior');
    expect(html).toContain('Ana &lt;script&gt; (Caja 1)');
    expect(html).not.toContain('Inactiva');
  });
});
