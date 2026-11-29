import { Module } from '@nestjs/common';

import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { ReportsModule } from '../reports/reports.module';
import { MailerService } from './mailer.service';
import { MonthlyReportController } from './monthly-report.controller';
import { MonthlyReportScheduler } from './monthly-report.scheduler';
import { MonthlyReportService } from './monthly-report.service';

@Module({
  imports: [ReportsModule],
  controllers: [MonthlyReportController],
  providers: [MailerService, MonthlyReportService, MonthlyReportScheduler, PermissionsGuard],
})
export class MonthlyReportModule {}
