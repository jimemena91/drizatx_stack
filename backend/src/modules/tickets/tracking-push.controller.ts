import { Body, Controller, Get, Header, HttpCode, Param, Post, UsePipes, ValidationPipe } from '@nestjs/common';
import { Type } from 'class-transformer';
import { IsString, IsUrl, MaxLength, ValidateNested } from 'class-validator';

import { TrackingPushService } from './tracking-push.service';

class PushKeysDto {
  @IsString() @MaxLength(255) p256dh: string;
  @IsString() @MaxLength(255) auth: string;
}

class SubscribeDto {
  @IsUrl({ protocols: ['https'], require_protocol: true }) @MaxLength(2048) endpoint: string;
  @ValidateNested() @Type(() => PushKeysDto) keys: PushKeysDto;
}

class UnsubscribeDto {
  @IsString() @MaxLength(2048) endpoint: string;
}

/** Público (el cliente no tiene sesión): el token del QR es la credencial. */
@Controller('track-push')
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class TrackingPushController {
  constructor(private readonly push: TrackingPushService) {}

  @Get('key')
  @Header('Cache-Control', 'no-store')
  key() {
    const publicKey = this.push.publicKey();
    return { enabled: publicKey !== null, publicKey };
  }

  @Post(':token/subscribe')
  async subscribe(@Param('token') token: string, @Body() body: SubscribeDto) {
    await this.push.subscribe(token, body);
    return { ok: true };
  }

  @Post(':token/unsubscribe')
  @HttpCode(200)
  async unsubscribe(@Param('token') token: string, @Body() body: UnsubscribeDto) {
    await this.push.unsubscribe(token, body.endpoint);
    return { ok: true };
  }
}
