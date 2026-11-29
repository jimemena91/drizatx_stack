import { Body, Controller, Post, UseGuards, UsePipes, ValidationPipe } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { IsArray, IsBoolean, IsEmail, IsOptional, IsString, Matches } from 'class-validator';

import { PermissionsGuard } from '../../common/guards/permissions.guard';
import { Permissions } from '../../common/decorators/permissions.decorator';
import { Permission } from '../../common/enums/permission.enum';
import { MonthlyReportService } from './monthly-report.service';

class SendMonthlyReportDto {
  @IsOptional() @IsString() @Matches(/^\d{4}-(0[1-9]|1[0-2])$/, { message: 'month debe ser YYYY-MM' })
  month?: string;

  @IsOptional() @IsArray() @IsEmail({}, { each: true })
  to?: string[];

  /** true = no envía, devuelve el HTML para revisarlo. */
  @IsOptional() @IsBoolean()
  dryRun?: boolean;
}

@Controller('reports/monthly')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
export class MonthlyReportController {
  constructor(private readonly monthlyReport: MonthlyReportService) {}

  @Post('send')
  @Permissions(Permission.VIEW_REPORTS)
  @UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
  send(@Body() body: SendMonthlyReportDto) {
    return this.monthlyReport.run({ month: body.month, to: body.to, dryRun: body.dryRun });
  }
}
