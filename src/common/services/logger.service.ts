import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';

export interface LogContext {
  correlationId?: string;
  event?: string;
  method?: string;
  url?: string;
  statusCode?: number;
  duration?: number;
  error?: string;
  stack?: string;
  transactionId?: string;
  userId?: string;
  amount?: number;
  cardLastFour?: string;
  timestamp?: string;
  userAgent?: string;
  ip?: string;
  bodySize?: number;
  responseSize?: number;
  [key: string]: any;
}

@Injectable()
export class LoggerService {
  private logger: winston.Logger;

  constructor(private configService: ConfigService) {
    this.logger = winston.createLogger({
      level: this.configService.get('LOG_LEVEL', 'info'),
      format: winston.format.combine(
        winston.format.timestamp({
          format: 'YYYY-MM-DD HH:mm:ss.SSS'
        }),
        winston.format.errors({ stack: true }),
        winston.format.json(),
        winston.format.printf((info) => {
          const { timestamp, level, message, ...meta } = info;
          return JSON.stringify({
            timestamp,
            level: level.toUpperCase(),
            message,
            ...meta,
          });
        })
      ),
      defaultMeta: {
        service: 'payment-api',
        version: '1.0.0',
        environment: this.configService.get('NODE_ENV', 'development'),
      },
      transports: [
        // Console transport for development
        new winston.transports.Console({
          format: winston.format.combine(
            winston.format.colorize(),
            winston.format.simple(),
            winston.format.printf((info) => {
              const { timestamp, level, message, correlationId, event, ...meta } = info;
              const correlationStr = correlationId ? `[${String(correlationId).substring(0, 8)}]` : '';
              const eventStr = event ? `[${event}]` : '';
              const metaStr = Object.keys(meta).length ? ` ${JSON.stringify(meta)}` : '';
              return `${timestamp} ${level} ${correlationStr}${eventStr} ${message}${metaStr}`;
            })
          ),
        }),
        
        // File transport for all logs
        new DailyRotateFile({
          filename: 'logs/application-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '14d',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        }),
        
        // Separate file for error logs
        new DailyRotateFile({
          filename: 'logs/error-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          level: 'error',
          maxSize: '20m',
          maxFiles: '30d',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json()
          ),
        }),
        
        // Separate file for payment-related logs
        new DailyRotateFile({
          filename: 'logs/payments-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '90d',
          format: winston.format.combine(
            winston.format.timestamp(),
            winston.format.json(),
            winston.format((info) => {
              // Only log payment-related events to this file
              const paymentEvents = [
                'payment_initiated',
                'payment_success',
                'payment_failed',
                'payment_authorized',
                'payment_captured',
                'payment_voided',
                'payment_refunded',
                'subscription_created',
                'subscription_cancelled',
                'webhook_received',
                'webhook_processed'
              ];
              return paymentEvents.includes(String(info.event)) ? info : false;
            })()
          ),
        }),
      ],
      // Handle uncaught exceptions and unhandled promise rejections
      exceptionHandlers: [
        new DailyRotateFile({
          filename: 'logs/exceptions-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '30d',
        }),
      ],
      rejectionHandlers: [
        new DailyRotateFile({
          filename: 'logs/rejections-%DATE%.log',
          datePattern: 'YYYY-MM-DD',
          maxSize: '20m',
          maxFiles: '30d',
        }),
      ],
    });
  }

  log(message: string | LogContext, context?: LogContext) {
    if (typeof message === 'string') {
      this.logger.info(message, {
        correlationId: process.env.CORRELATION_ID,
        ...context,
      });
    } else {
      this.logger.info(message.message || 'Log entry', {
        correlationId: process.env.CORRELATION_ID,
        ...message,
      });
    }
  }

  error(message: string | LogContext, trace?: string, context?: LogContext) {
    if (typeof message === 'string') {
      this.logger.error(message, {
        correlationId: process.env.CORRELATION_ID,
        stack: trace,
        ...context,
      });
    } else {
      this.logger.error(message.message || message.error || 'Error occurred', {
        correlationId: process.env.CORRELATION_ID,
        stack: trace,
        ...message,
      });
    }
  }

  warn(message: string | LogContext, context?: LogContext) {
    if (typeof message === 'string') {
      this.logger.warn(message, {
        correlationId: process.env.CORRELATION_ID,
        ...context,
      });
    } else {
      this.logger.warn(message.message || 'Warning', {
        correlationId: process.env.CORRELATION_ID,
        ...message,
      });
    }
  }

  debug(message: string | LogContext, context?: LogContext) {
    if (typeof message === 'string') {
      this.logger.debug(message, {
        correlationId: process.env.CORRELATION_ID,
        ...context,
      });
    } else {
      this.logger.debug(message.message || 'Debug entry', {
        correlationId: process.env.CORRELATION_ID,
        ...message,
      });
    }
  }

  // Payment-specific logging methods
  logPaymentEvent(event: string, data: LogContext) {
    this.logger.info(`Payment ${event}`, {
      event: `payment_${event}`,
      correlationId: process.env.CORRELATION_ID,
      timestamp: new Date().toISOString(),
      ...data,
    });
  }

  logWebhookEvent(event: string, data: LogContext) {
    this.logger.info(`Webhook ${event}`, {
      event: `webhook_${event}`,
      correlationId: process.env.CORRELATION_ID,
      timestamp: new Date().toISOString(),
      ...data,
    });
  }

  // Performance logging
  logPerformance(operation: string, duration: number, context?: LogContext) {
    this.logger.info(`Performance: ${operation}`, {
      event: 'performance_metric',
      operation,
      duration,
      correlationId: process.env.CORRELATION_ID,
      timestamp: new Date().toISOString(),
      ...context,
    });
  }

  // Business metrics logging
  logBusinessMetric(metric: string, value: number, unit: string, context?: LogContext) {
    this.logger.info(`Business metric: ${metric}`, {
      event: 'business_metric',
      metric,
      value,
      unit,
      correlationId: process.env.CORRELATION_ID,
      timestamp: new Date().toISOString(),
      ...context,
    });
  }
}