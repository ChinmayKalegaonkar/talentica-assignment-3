import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';

export interface RequestWithCorrelationId extends Request {
  correlationId: string;
}

@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: RequestWithCorrelationId, res: Response, next: NextFunction) {
    // Check for existing correlation ID in headers (from upstream services)
    const existingCorrelationId = req.headers['x-correlation-id'] as string;
    
    // Use existing correlation ID or generate a new one
    const correlationId = existingCorrelationId || uuidv4();
    
    // Attach correlation ID to request object
    req.correlationId = correlationId;
    
    // Add correlation ID to response headers for downstream services
    res.setHeader('x-correlation-id', correlationId);
    
    // Set correlation ID in async local storage for use in services
    process.env.CORRELATION_ID = correlationId;
    
    next();
  }
}