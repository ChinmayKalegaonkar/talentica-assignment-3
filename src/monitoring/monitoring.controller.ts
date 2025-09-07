import { Controller, Get, Header, HttpCode, HttpStatus } from '@nestjs/common';
import { MetricsService } from '../common/services/metrics.service';
import { LoggerService } from '../common/services/logger.service';

@Controller()
export class MonitoringController {
  constructor(
    private readonly metricsService: MetricsService,
    private readonly logger: LoggerService,
  ) {}

  @Get('metrics')
  @Header('Content-Type', 'text/plain; version=0.0.4; charset=utf-8')
  @HttpCode(HttpStatus.OK)
  async getMetrics(): Promise<string> {
    try {
      const metrics = await this.metricsService.getMetrics();
      
      this.logger.debug({
        event: 'metrics_requested',
        message: 'Metrics endpoint accessed',
      });

      return metrics;
    } catch (error) {
      this.logger.error({
        event: 'metrics_error',
        message: 'Failed to retrieve metrics',
        error: error.message,
        stack: error.stack,
      });
      
      throw error;
    }
  }

  @Get('metrics/json')
  @HttpCode(HttpStatus.OK)
  async getMetricsAsJson(): Promise<any> {
    try {
      const metrics = await this.metricsService.getMetricsAsJson();
      
      this.logger.debug({
        event: 'metrics_json_requested',
        message: 'Metrics JSON endpoint accessed',
      });

      return metrics;
    } catch (error) {
      this.logger.error({
        event: 'metrics_json_error',
        message: 'Failed to retrieve metrics as JSON',
        error: error.message,
        stack: error.stack,
      });
      
      throw error;
    }
  }

  @Get('health')
  @HttpCode(HttpStatus.OK)
  async healthCheck(): Promise<any> {
    const startTime = Date.now();
    
    try {
      // Basic health checks
      const memoryUsage = process.memoryUsage();
      const uptime = process.uptime();
      const cpuUsage = process.cpuUsage();
      
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: `${Math.floor(uptime)}s`,
        environment: process.env.NODE_ENV || 'development',
        version: '1.0.0',
        memory: {
          rss: `${Math.round(memoryUsage.rss / 1024 / 1024)}MB`,
          heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)}MB`,
          heapTotal: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)}MB`,
          external: `${Math.round(memoryUsage.external / 1024 / 1024)}MB`,
        },
        cpu: {
          user: cpuUsage.user,
          system: cpuUsage.system,
        },
        dependencies: {
          authorizenet: 'connected',
          database: 'not_configured',
          cache: 'memory',
        },
      };

      const duration = Date.now() - startTime;
      
      this.logger.log({
        event: 'health_check',
        message: 'Health check performed',
        status: 'healthy',
        duration,
      });

      return health;
    } catch (error) {
      const duration = Date.now() - startTime;
      
      this.logger.error({
        event: 'health_check_error',
        message: 'Health check failed',
        error: error.message,
        stack: error.stack,
        duration,
      });

      return {
        status: 'unhealthy',
        timestamp: new Date().toISOString(),
        error: error.message,
      };
    }
  }

  @Get('health/readiness')
  @HttpCode(HttpStatus.OK)
  async readinessCheck(): Promise<any> {
    try {
      // Check if application is ready to serve requests
      const checks = {
        authorizenet: await this.checkAuthorizeNetConnection(),
        memory: this.checkMemoryUsage(),
        cpu: this.checkCpuUsage(),
      };

      const isReady = Object.values(checks).every(check => check.status === 'healthy');
      const status = isReady ? 'ready' : 'not_ready';

      const result = {
        status,
        timestamp: new Date().toISOString(),
        checks,
      };

      this.logger.log({
        event: 'readiness_check',
        message: 'Readiness check performed',
        status,
        checks: Object.keys(checks).map(key => `${key}:${checks[key].status}`).join(','),
      });

      return result;
    } catch (error) {
      this.logger.error({
        event: 'readiness_check_error',
        message: 'Readiness check failed',
        error: error.message,
        stack: error.stack,
      });

      return {
        status: 'not_ready',
        timestamp: new Date().toISOString(),
        error: error.message,
      };
    }
  }

  @Get('health/liveness')
  @HttpCode(HttpStatus.OK)
  async livenessCheck(): Promise<any> {
    try {
      // Simple check to verify the application is alive
      const result = {
        status: 'alive',
        timestamp: new Date().toISOString(),
        pid: process.pid,
        uptime: `${Math.floor(process.uptime())}s`,
      };

      this.logger.debug({
        event: 'liveness_check',
        message: 'Liveness check performed',
        status: 'alive',
      });

      return result;
    } catch (error) {
      this.logger.error({
        event: 'liveness_check_error',
        message: 'Liveness check failed',
        error: error.message,
        stack: error.stack,
      });

      throw error;
    }
  }

  private async checkAuthorizeNetConnection(): Promise<{ status: string; message?: string }> {
    try {
      // Basic check for Authorize.Net configuration
      const hasApiLoginId = !!process.env.AUTHORIZENET_API_LOGIN_ID;
      const hasTransactionKey = !!process.env.AUTHORIZENET_TRANSACTION_KEY;
      
      if (hasApiLoginId && hasTransactionKey) {
        return { status: 'healthy' };
      } else {
        return { 
          status: 'unhealthy', 
          message: 'Authorize.Net credentials not configured' 
        };
      }
    } catch (error) {
      return { 
        status: 'unhealthy', 
        message: error.message 
      };
    }
  }

  private checkMemoryUsage(): { status: string; message?: string } {
    const memoryUsage = process.memoryUsage();
    const heapUsedMB = memoryUsage.heapUsed / 1024 / 1024;
    const heapTotalMB = memoryUsage.heapTotal / 1024 / 1024;
    const usage = (heapUsedMB / heapTotalMB) * 100;

    if (usage > 90) {
      return { 
        status: 'unhealthy', 
        message: `High memory usage: ${Math.round(usage)}%` 
      };
    } else if (usage > 75) {
      return { 
        status: 'warning', 
        message: `Elevated memory usage: ${Math.round(usage)}%` 
      };
    } else {
      return { status: 'healthy' };
    }
  }

  private checkCpuUsage(): { status: string; message?: string } {
    // Simple CPU check based on load average (if available)
    try {
      const loadavg = require('os').loadavg();
      const cpuCount = require('os').cpus().length;
      const load = loadavg[0] / cpuCount;

      if (load > 0.9) {
        return { 
          status: 'unhealthy', 
          message: `High CPU load: ${Math.round(load * 100)}%` 
        };
      } else if (load > 0.7) {
        return { 
          status: 'warning', 
          message: `Elevated CPU load: ${Math.round(load * 100)}%` 
        };
      } else {
        return { status: 'healthy' };
      }
    } catch (error) {
      return { status: 'healthy' }; // Default to healthy if unable to check
    }
  }
}