import { BadRequestException, Injectable, Logger } from '@nestjs/common';

import { ReportsService } from '../reports/reports.service';
import { ReportsExcelService } from '../reports/reports-excel.service';
import { ReportsQueryDto } from '../reports/dto/reports-query.dto';
import { MailerService } from './mailer.service';
import { renderMonthlyEmail, type MonthlyReportData } from './monthly-report.render';
import { MONTH_PATTERN, monthRange, parseRecipients, previousMonth } from './monthly-report.util';

export interface MonthlyReportResult {
  month: string;
  sent: boolean;
  dryRun: boolean;
  recipients: string[];
  subject: string;
  html?: string;
  attachmentIncluded: boolean;
}

@Injectable()
export class MonthlyReportService {
  private readonly logger = new Logger(MonthlyReportService.name);

  constructor(
    private readonly reports: ReportsService,
    private readonly reportsExcel: ReportsExcelService,
    private readonly mailer: MailerService,
  ) {}

  private query(month: string): ReportsQueryDto {
    const { from, to } = monthRange(month);
    return Object.assign(new ReportsQueryDto(), { from, to, granularity: 'day', tz: 'America/Argentina/Mendoza' });
  }

  async buildData(month: string): Promise<MonthlyReportData> {
    const { label } = monthRange(month);
    const q = this.query(month);
    const [summary, services] = await Promise.all([this.reports.summary(q), this.reports.serviceMetrics(q)]);

    // El mes anterior es solo un extra de comparación: si falla, el resumen sale igual.
    const [prevYear, prevMonth] = month.split('-').map(Number);
    const prevKey = prevMonth === 1 ? `${prevYear - 1}-12` : `${prevYear}-${String(prevMonth - 1).padStart(2, '0')}`;
    const previous = await this.reports
      .summary(this.query(prevKey))
      .then((s) => (s.totals.total > 0 ? { attended: s.totals.attended, tmeSec: s.kpis.tmeSec } : null))
      .catch(() => null);

    return {
      businessName: process.env.BUSINESS_NAME || 'DrizaTx',
      monthLabel: label,
      totals: {
        total: summary.totals.total,
        attended: summary.totals.attended,
        // Algunos entornos todavía no traen `absent` en el resumen: mejor "—" que un 0 engañoso.
        absent: (summary.totals as { absent?: number }).absent ?? null,
        cancelled: summary.totals.cancelled,
      },
      tmeSec: summary.kpis.tmeSec,
      tmaSec: summary.kpis.tmaSec,
      services: services.map((s) => ({
        serviceName: s.serviceName,
        productiveAttentions: s.productiveAttentions,
        avgWaitSec: s.avgWaitSec,
      })),
      operators: summary.operators
        .filter((o) => o.productiveAttentions > 0)
        .map((o) => ({
          name: o.name,
          position: o.position,
          productiveAttentions: o.productiveAttentions,
          avgHandleSec: o.avgHandleSec,
        })),
      previous,
    };
  }

  /**
   * Arma y envía el resumen del mes indicado (por defecto, el mes anterior).
   * Con `dryRun` no manda nada: devuelve el HTML para revisarlo.
   */
  async run(options: { month?: string; to?: string[]; dryRun?: boolean; now?: Date } = {}): Promise<MonthlyReportResult> {
    const month = options.month ?? previousMonth(options.now ?? new Date());
    if (!MONTH_PATTERN.test(month)) throw new BadRequestException('El mes debe tener formato YYYY-MM.');

    const recipients = options.to?.length ? options.to : parseRecipients(process.env.MONTHLY_REPORT_TO);
    const dryRun = Boolean(options.dryRun);
    if (!dryRun && recipients.length === 0) {
      throw new BadRequestException('No hay destinatarios: configurá MONTHLY_REPORT_TO o indicá "to".');
    }

    const data = await this.buildData(month);
    const { subject, html, text } = renderMonthlyEmail(data);

    let attachment: { filename: string; content: Buffer } | null = null;
    if (!dryRun) {
      try {
        const { workbook, filename } = await this.reportsExcel.build(this.query(month));
        attachment = { filename, content: Buffer.from(await workbook.xlsx.writeBuffer()) };
      } catch (error) {
        // El mail vale más que el adjunto: si el Excel falla, sale igual sin él.
        this.logger.warn(`No se pudo generar el Excel adjunto: ${error instanceof Error ? error.message : error}`);
      }
      await this.mailer.send({ to: recipients, subject, html, text, attachments: attachment ? [attachment] : undefined });
    }

    return {
      month,
      sent: !dryRun,
      dryRun,
      recipients,
      subject,
      html: dryRun ? html : undefined,
      attachmentIncluded: Boolean(attachment),
    };
  }
}
