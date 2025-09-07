import { Module } from '@nestjs/common';
import { MonitoringController } from './monitoring.controller';
import { MetricsService } from '../common/services/metrics.service';
import { LoggerService } from '../common/services/logger.service';

@Module({
  controllers: [MonitoringController],
  providers: [MetricsService, LoggerService],
  exports: [MetricsService, LoggerService],
})
export class MonitoringModule {}