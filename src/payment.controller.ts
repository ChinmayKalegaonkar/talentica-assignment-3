import { Controller, Post, Body, Param, ValidationPipe, UsePipes } from '@nestjs/common';
import { PaymentsService } from './payments/payments.service';
import { PurchaseDto } from './payments/dto/purchase.dto';
import { AuthorizeDto } from './payments/dto/authorize.dto';
import { CaptureDto } from './payments/dto/capture.dto';
import { RefundDto } from './payments/dto/refund.dto';
import { SubscriptionDto } from './payments/dto/subscription.dto';

@Controller('api/payments')
@UsePipes(new ValidationPipe({ transform: true }))
export class PaymentController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post('purchase')
  async processPurchase(@Body() purchaseDto: PurchaseDto) {
    return this.paymentsService.processPurchase(purchaseDto);
  }

  @Post('authorize')
  async authorizePayment(@Body() authorizeDto: AuthorizeDto) {
    return this.paymentsService.authorizePayment(authorizeDto);
  }

  @Post('capture')
  async capturePayment(@Body() captureDto: CaptureDto) {
    return this.paymentsService.capturePayment(captureDto);
  }

  @Post('cancel/:transactionId')
  async cancelAuthorization(@Param('transactionId') transactionId: string) {
    return this.paymentsService.cancelAuthorization(transactionId);
  }

  @Post('refund')
  async processRefund(@Body() refundDto: RefundDto) {
    return this.paymentsService.processRefund(refundDto);
  }

  @Post('subscriptions')
  async createSubscription(@Body() subscriptionDto: SubscriptionDto) {
    return this.paymentsService.createSubscription(subscriptionDto);
  }
}
