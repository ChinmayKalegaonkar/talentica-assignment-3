import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { LoggerService } from '../services/logger.service';
import { RequestWithCorrelationId } from '../middleware/correlation-id.middleware';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(private readonly logger: LoggerService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest<RequestWithCorrelationId>();
    const response = context.switchToHttp().getResponse();
    const { method, url, body, headers, correlationId } = request;
    
    const startTime = Date.now();
    const userAgent = headers['user-agent'] || 'Unknown';
    const ip = request.ip || request.connection.remoteAddress || 'Unknown';
    
    // Log incoming request
    this.logger.log({
      event: 'http_request_start',
      correlationId,
      method,
      url,
      userAgent,
      ip,
      bodySize: JSON.stringify(body || '').length,
      timestamp: new Date().toISOString(),
    });

    return next.handle().pipe(
      tap((data) => {
        const duration = Date.now() - startTime;
        
        // Log successful response
        this.logger.log({
          event: 'http_request_success',
          correlationId,
          method,
          url,
          statusCode: response.statusCode,
          duration,
          responseSize: JSON.stringify(data).length,
          timestamp: new Date().toISOString(),
        });
      }),
      catchError((error) => {
        const duration = Date.now() - startTime;
        
        // Log error response
        this.logger.error({
          event: 'http_request_error',
          correlationId,
          method,
          url,
          statusCode: error.status || 500,
          duration,
          error: error.message,
          stack: error.stack,
          timestamp: new Date().toISOString(),
        });
        
        throw error;
      }),
    );
  }
}