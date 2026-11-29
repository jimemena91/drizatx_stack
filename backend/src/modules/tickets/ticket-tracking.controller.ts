import { Controller, Get, Header, Param } from '@nestjs/common';

import { TicketTracking, TicketTrackingService } from './ticket-tracking.service';

/** Público (sin sesión): lo consulta el cliente desde el QR de su ticket. */
@Controller('track')
export class TicketTrackingController {
  constructor(private readonly tracking: TicketTrackingService) {}

  @Get(':token')
  @Header('Cache-Control', 'no-store')
  track(@Param('token') token: string): Promise<TicketTracking> {
    return this.tracking.track(token);
  }
}
