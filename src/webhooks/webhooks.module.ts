import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { WebhooksController } from './webhooks.controller';
import { WebhooksService } from './webhooks.service';
import { LoggerService } from '../common/services/logger.service';
import { MetricsService } from '../common/services/metrics.service';

@Module({
  imports: [ConfigModule],
  controllers: [WebhooksController],
  providers: [WebhooksService, LoggerService, MetricsService],
  exports: [WebhooksService, LoggerService, MetricsService],
})
export class WebhooksModule {}