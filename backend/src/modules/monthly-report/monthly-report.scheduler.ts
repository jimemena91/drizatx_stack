import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';

import { MailerService } from './mailer.service';
import { MonthlyReportService } from './monthly-report.service';
import { parseRecipients } from './monthly-report.util';

@Injectable()
export class MonthlyReportScheduler {
  private readonly logger = new Logger(MonthlyReportScheduler.name);

  constructor(
    private readonly monthlyReport: MonthlyReportService,
    private readonly mailer: MailerService,
  ) {}

  /** Día 1 de cada mes, 08:00 (Mendoza). Solo actúa si el cliente tiene mail y destinatarios configurados. */
  @Cron('0 8 1 * *', { timeZone: 'America/Argentina/Mendoza' })
  async sendMonthlySummary() {
    if (process.env.MONTHLY_REPORT_ENABLED !== 'true') return;

    if (!this.mailer.isConfigured() || parseRecipients(process.env.MONTHLY_REPORT_TO).length === 0) {
      this.logger.warn('Resumen mensual activado pero falta SMTP_HOST/SMTP_FROM o MONTHLY_REPORT_TO: no se envía.');
      return;
    }

    try {
      const result = await this.monthlyReport.run();
      this.logger.log(`Resumen mensual ${result.month} enviado a ${result.recipients.length} destinatario(s).`);
    } catch (error) {
      this.logger.error('Falló el envío del resumen mensual', error instanceof Error ? error.stack : String(error));
    }
  }
}
