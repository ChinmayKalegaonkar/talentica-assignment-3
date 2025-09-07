import { Injectable } from '@nestjs/common';
import * as client from 'prom-client';

@Injectable()
export class MetricsService {
  private readonly register: client.Registry;

  // HTTP metrics
  private readonly httpRequestDuration: client.Histogram<string>;
  private readonly httpRequestTotal: client.Counter<string>;
  private readonly httpRequestSize: client.Histogram<string>;
  private readonly httpResponseSize: client.Histogram<string>;

  // Payment metrics
  private readonly paymentTransactionTotal: client.Counter<string>;
  private readonly paymentTransactionDuration: client.Histogram<string>;
  private readonly paymentTransactionAmount: client.Histogram<string>;
  private readonly paymentErrorTotal: client.Counter<string>;

  // Webhook metrics
  private readonly webhookRequestTotal: client.Counter<string>;
  private readonly webhookProcessingDuration: client.Histogram<string>;
  private readonly webhookErrorTotal: client.Counter<string>;

  // Business metrics
  private readonly subscriptionTotal: client.Counter<string>;
  private readonly refundTotal: client.Counter<string>;
  private readonly refundAmount: client.Histogram<string>;

  // System metrics
  private readonly activeConnections: client.Gauge<string>;
  private readonly memoryUsage: client.Gauge<string>;
  private readonly cpuUsage: client.Gauge<string>;

  constructor() {
    // Create a new registry
    this.register = new client.Registry();

    // Add default metrics (CPU, memory, etc.)
    client.collectDefaultMetrics({
      register: this.register,
      prefix: 'payment_api_',
      gcDurationBuckets: [0.001, 0.01, 0.1, 1, 2, 5],
    });

    // Initialize HTTP metrics
    this.httpRequestDuration = new client.Histogram({
      name: 'payment_api_http_request_duration_seconds',
      help: 'Duration of HTTP requests in seconds',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [0.001, 0.005, 0.01, 0.05, 0.1, 0.5, 1, 2, 5],
      registers: [this.register],
    });

    this.httpRequestTotal = new client.Counter({
      name: 'payment_api_http_requests_total',
      help: 'Total number of HTTP requests',
      labelNames: ['method', 'route', 'status_code'],
      registers: [this.register],
    });

    this.httpRequestSize = new client.Histogram({
      name: 'payment_api_http_request_size_bytes',
      help: 'Size of HTTP requests in bytes',
      labelNames: ['method', 'route'],
      buckets: [10, 100, 1000, 10000, 100000],
      registers: [this.register],
    });

    this.httpResponseSize = new client.Histogram({
      name: 'payment_api_http_response_size_bytes',
      help: 'Size of HTTP responses in bytes',
      labelNames: ['method', 'route', 'status_code'],
      buckets: [10, 100, 1000, 10000, 100000],
      registers: [this.register],
    });

    // Initialize Payment metrics
    this.paymentTransactionTotal = new client.Counter({
      name: 'payment_api_payment_transactions_total',
      help: 'Total number of payment transactions',
      labelNames: ['type', 'status', 'card_type'],
      registers: [this.register],
    });

    this.paymentTransactionDuration = new client.Histogram({
      name: 'payment_api_payment_transaction_duration_seconds',
      help: 'Duration of payment transactions in seconds',
      labelNames: ['type', 'status'],
      buckets: [0.1, 0.5, 1, 2, 5, 10, 30],
      registers: [this.register],
    });

    this.paymentTransactionAmount = new client.Histogram({
      name: 'payment_api_payment_transaction_amount_usd',
      help: 'Amount of payment transactions in USD',
      labelNames: ['type', 'status'],
      buckets: [1, 10, 50, 100, 500, 1000, 5000, 10000],
      registers: [this.register],
    });

    this.paymentErrorTotal = new client.Counter({
      name: 'payment_api_payment_errors_total',
      help: 'Total number of payment errors',
      labelNames: ['type', 'error_code', 'error_type'],
      registers: [this.register],
    });

    // Initialize Webhook metrics
    this.webhookRequestTotal = new client.Counter({
      name: 'payment_api_webhook_requests_total',
      help: 'Total number of webhook requests',
      labelNames: ['event_type', 'status'],
      registers: [this.register],
    });

    this.webhookProcessingDuration = new client.Histogram({
      name: 'payment_api_webhook_processing_duration_seconds',
      help: 'Duration of webhook processing in seconds',
      labelNames: ['event_type', 'status'],
      buckets: [0.001, 0.01, 0.1, 0.5, 1, 2, 5],
      registers: [this.register],
    });

    this.webhookErrorTotal = new client.Counter({
      name: 'payment_api_webhook_errors_total',
      help: 'Total number of webhook processing errors',
      labelNames: ['event_type', 'error_type'],
      registers: [this.register],
    });

    // Initialize Business metrics
    this.subscriptionTotal = new client.Counter({
      name: 'payment_api_subscriptions_total',
      help: 'Total number of subscriptions',
      labelNames: ['status', 'plan_type'],
      registers: [this.register],
    });

    this.refundTotal = new client.Counter({
      name: 'payment_api_refunds_total',
      help: 'Total number of refunds',
      labelNames: ['type', 'status'],
      registers: [this.register],
    });

    this.refundAmount = new client.Histogram({
      name: 'payment_api_refund_amount_usd',
      help: 'Amount of refunds in USD',
      labelNames: ['type', 'status'],
      buckets: [1, 10, 50, 100, 500, 1000, 5000],
      registers: [this.register],
    });

    // Initialize System metrics
    this.activeConnections = new client.Gauge({
      name: 'payment_api_active_connections',
      help: 'Number of active connections',
      registers: [this.register],
    });

    this.memoryUsage = new client.Gauge({
      name: 'payment_api_memory_usage_bytes',
      help: 'Memory usage in bytes',
      labelNames: ['type'],
      registers: [this.register],
    });

    this.cpuUsage = new client.Gauge({
      name: 'payment_api_cpu_usage_percent',
      help: 'CPU usage percentage',
      registers: [this.register],
    });

    // Start collecting system metrics
    this.startSystemMetricsCollection();
  }

  getRegistry(): client.Registry {
    return this.register;
  }

  // HTTP Metrics
  recordHttpRequest(method: string, route: string, statusCode: number, duration: number, requestSize: number, responseSize: number) {
    const labels = { method, route, status_code: statusCode.toString() };
    
    this.httpRequestDuration.observe(labels, duration / 1000); // Convert to seconds
    this.httpRequestTotal.inc(labels);
    this.httpRequestSize.observe({ method, route }, requestSize);
    this.httpResponseSize.observe(labels, responseSize);
  }

  // Payment Metrics
  recordPaymentTransaction(type: string, status: string, cardType: string, amount: number, duration: number) {
    const labels = { type, status, card_type: cardType };
    
    this.paymentTransactionTotal.inc(labels);
    this.paymentTransactionDuration.observe({ type, status }, duration / 1000);
    this.paymentTransactionAmount.observe({ type, status }, amount);
  }

  recordPaymentError(type: string, errorCode: string, errorType: string) {
    this.paymentErrorTotal.inc({ type, error_code: errorCode, error_type: errorType });
  }

  // Webhook Metrics
  recordWebhookRequest(eventType: string, status: string, duration: number) {
    const labels = { event_type: eventType, status };
    
    this.webhookRequestTotal.inc(labels);
    this.webhookProcessingDuration.observe(labels, duration / 1000);
  }

  recordWebhookError(eventType: string, errorType: string) {
    this.webhookErrorTotal.inc({ event_type: eventType, error_type: errorType });
  }

  // Business Metrics
  recordSubscription(status: string, planType: string) {
    this.subscriptionTotal.inc({ status, plan_type: planType });
  }

  recordRefund(type: string, status: string, amount: number) {
    const labels = { type, status };
    
    this.refundTotal.inc(labels);
    this.refundAmount.observe(labels, amount);
  }

  // System Metrics
  setActiveConnections(count: number) {
    this.activeConnections.set(count);
  }

  private startSystemMetricsCollection() {
    // Collect memory usage every 30 seconds
    setInterval(() => {
      const memUsage = process.memoryUsage();
      this.memoryUsage.set({ type: 'rss' }, memUsage.rss);
      this.memoryUsage.set({ type: 'heap_used' }, memUsage.heapUsed);
      this.memoryUsage.set({ type: 'heap_total' }, memUsage.heapTotal);
      this.memoryUsage.set({ type: 'external' }, memUsage.external);
    }, 30000);

    // Collect CPU usage every 10 seconds
    let lastCpuUsage = process.cpuUsage();
    setInterval(() => {
      const currentCpuUsage = process.cpuUsage();
      const cpuDiff = process.cpuUsage(lastCpuUsage);
      const cpuPercent = ((cpuDiff.user + cpuDiff.system) / 1000000) * 100; // Convert to percentage
      
      this.cpuUsage.set(Math.min(cpuPercent, 100)); // Cap at 100%
      lastCpuUsage = currentCpuUsage;
    }, 10000);
  }

  // Helper method to get metrics as Prometheus format
  async getMetrics(): Promise<string> {
    return this.register.metrics();
  }

  // Helper method to get metrics as JSON
  async getMetricsAsJson(): Promise<any> {
    const metrics = await this.register.getMetricsAsJSON();
    return {
      timestamp: new Date().toISOString(),
      metrics: metrics.reduce((acc, metric) => {
        acc[metric.name] = metric;
        return acc;
      }, {} as any),
    };
  }

  // Custom gauge for tracking specific business metrics
  createCustomGauge(name: string, help: string, labelNames: string[] = []) {
    return new client.Gauge({
      name: `payment_api_${name}`,
      help,
      labelNames,
      registers: [this.register],
    });
  }

  // Custom counter for tracking specific business events
  createCustomCounter(name: string, help: string, labelNames: string[] = []) {
    return new client.Counter({
      name: `payment_api_${name}`,
      help,
      labelNames,
      registers: [this.register],
    });
  }

  // Custom histogram for tracking specific business metrics with buckets
  createCustomHistogram(name: string, help: string, labelNames: string[] = [], buckets: number[] = []) {
    return new client.Histogram({
      name: `payment_api_${name}`,
      help,
      labelNames,
      buckets: buckets.length ? buckets : [0.1, 0.5, 1, 2, 5, 10],
      registers: [this.register],
    });
  }
}