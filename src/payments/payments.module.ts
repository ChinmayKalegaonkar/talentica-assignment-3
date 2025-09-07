import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PaymentsService } from './payments.service';
import { LoggerService } from '../common/services/logger.service';
import { MetricsService } from '../common/services/metrics.service';

@Module({
  imports: [ConfigModule],
  providers: [PaymentsService, LoggerService, MetricsService],
  exports: [PaymentsService, LoggerService, MetricsService],
})
export class PaymentsModule {}