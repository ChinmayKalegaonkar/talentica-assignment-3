import { Injectable, BadRequestException, InternalServerErrorException, ConflictException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as AuthorizeNet from 'authorizenet';
import { PurchaseDto } from './dto/purchase.dto';
import { AuthorizeDto } from './dto/authorize.dto';
import { CaptureDto } from './dto/capture.dto';
import { RefundDto } from './dto/refund.dto';
import { SubscriptionDto } from './dto/subscription.dto';
import { PaymentResponse, SubscriptionResponse } from './interfaces/payment.interface';
import { IdempotencyUtil } from '../common/utils/idempotency.util';
import { Retry } from '../common/decorators/retry.decorator';
import { LoggerService } from '../common/services/logger.service';
import { MetricsService } from '../common/services/metrics.service';

@Injectable()
export class PaymentsService {
  private apiLoginId: string;
  private transactionKey: string;
  private environment: string;

  constructor(
    private configService: ConfigService,
    private logger: LoggerService,
    private metrics: MetricsService,
  ) {
    this.apiLoginId = this.configService.get<string>('AUTHORIZENET_API_LOGIN_ID') || '';
    this.transactionKey = this.configService.get<string>('AUTHORIZENET_TRANSACTION_KEY') || '';
    this.environment = this.configService.get<string>('AUTHORIZENET_ENVIRONMENT') === 'production' 
      ? AuthorizeNet.Constants.endpoint.production 
      : AuthorizeNet.Constants.endpoint.sandbox;
  }

  @Retry(3, 2000)
  async processPurchase(purchaseDto: PurchaseDto): Promise<PaymentResponse> {
    const startTime = Date.now();
    const cardType = this.getCardType(purchaseDto.cardNumber);
    
    this.logger.logPaymentEvent('initiated', {
      type: 'purchase',
      amount: purchaseDto.amount,
      cardType,
      email: purchaseDto.email,
    });

    const idempotencyKey = IdempotencyUtil.generateIdempotencyKey(purchaseDto);
    const cached = await IdempotencyUtil.checkDuplicateRequest(idempotencyKey);
    
    if (cached.isDuplicate) {
      this.logger.logPaymentEvent('duplicate_detected', {
        type: 'purchase',
        amount: purchaseDto.amount,
        cardType,
        idempotencyKey,
      });
      
      return cached.result;
    }
    const merchantAuthenticationType = new AuthorizeNet.APIContracts.MerchantAuthenticationType();
    merchantAuthenticationType.setName(this.apiLoginId);
    merchantAuthenticationType.setTransactionKey(this.transactionKey);

    const creditCard = new AuthorizeNet.APIContracts.CreditCardType();
    creditCard.setCardNumber(purchaseDto.cardNumber);
    creditCard.setExpirationDate(purchaseDto.expirationDate);
    creditCard.setCardCode(purchaseDto.cvv);

    const paymentType = new AuthorizeNet.APIContracts.PaymentType();
    paymentType.setCreditCard(creditCard);

    const transactionRequestType = new AuthorizeNet.APIContracts.TransactionRequestType();
    transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.AUTHCAPTURETRANSACTION);
    transactionRequestType.setPayment(paymentType);
    transactionRequestType.setAmount(purchaseDto.amount);
    transactionRequestType.setMerchantDescriptor(purchaseDto.description);

    const customerData = new AuthorizeNet.APIContracts.CustomerDataType();
    customerData.setType(AuthorizeNet.APIContracts.CustomerTypeEnum.INDIVIDUAL);
    customerData.setEmail(purchaseDto.email);
    transactionRequestType.setCustomer(customerData);

    const createRequest = new AuthorizeNet.APIContracts.CreateTransactionRequest();
    createRequest.setMerchantAuthentication(merchantAuthenticationType);
    createRequest.setTransactionRequest(transactionRequestType);

    try {
      const result = await this.executeTransaction(createRequest);
      const duration = Date.now() - startTime;
      
      // Log success
      this.logger.logPaymentEvent('success', {
        type: 'purchase',
        amount: purchaseDto.amount,
        cardType,
        transactionId: result.transactionId,
        authCode: result.authCode,
        duration,
      });
      
      // Record metrics
      this.metrics.recordPaymentTransaction('purchase', 'success', cardType, purchaseDto.amount, duration);
      
      IdempotencyUtil.storeRequestResult(idempotencyKey, result);
      return result;
    } catch (error) {
      const duration = Date.now() - startTime;
      
      // Log failure
      this.logger.logPaymentEvent('failed', {
        type: 'purchase',
        amount: purchaseDto.amount,
        cardType,
        error: error.errorText || error.message,
        errorCode: error.errorCode,
        duration,
      });
      
      // Record error metrics
      this.metrics.recordPaymentError('purchase', error.errorCode || 'unknown', error.errorText || 'unknown');
      
      throw error;
    }
  }

  async authorizePayment(authorizeDto: AuthorizeDto): Promise<PaymentResponse> {
    const merchantAuthenticationType = new AuthorizeNet.APIContracts.MerchantAuthenticationType();
    merchantAuthenticationType.setName(this.apiLoginId);
    merchantAuthenticationType.setTransactionKey(this.transactionKey);

    const creditCard = new AuthorizeNet.APIContracts.CreditCardType();
    creditCard.setCardNumber(authorizeDto.cardNumber);
    creditCard.setExpirationDate(authorizeDto.expirationDate);
    creditCard.setCardCode(authorizeDto.cvv);

    const paymentType = new AuthorizeNet.APIContracts.PaymentType();
    paymentType.setCreditCard(creditCard);

    const transactionRequestType = new AuthorizeNet.APIContracts.TransactionRequestType();
    transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.AUTHONLYTRANSACTION);
    transactionRequestType.setPayment(paymentType);
    transactionRequestType.setAmount(authorizeDto.amount);
    transactionRequestType.setMerchantDescriptor(authorizeDto.description);

    const customerData = new AuthorizeNet.APIContracts.CustomerDataType();
    customerData.setType(AuthorizeNet.APIContracts.CustomerTypeEnum.INDIVIDUAL);
    customerData.setEmail(authorizeDto.email);
    transactionRequestType.setCustomer(customerData);

    const createRequest = new AuthorizeNet.APIContracts.CreateTransactionRequest();
    createRequest.setMerchantAuthentication(merchantAuthenticationType);
    createRequest.setTransactionRequest(transactionRequestType);

    return this.executeTransaction(createRequest);
  }

  async capturePayment(captureDto: CaptureDto): Promise<PaymentResponse> {
    const merchantAuthenticationType = new AuthorizeNet.APIContracts.MerchantAuthenticationType();
    merchantAuthenticationType.setName(this.apiLoginId);
    merchantAuthenticationType.setTransactionKey(this.transactionKey);

    const transactionRequestType = new AuthorizeNet.APIContracts.TransactionRequestType();
    transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.PRIORAUTHCAPTURETRANSACTION);
    transactionRequestType.setRefTransId(captureDto.originalTransactionId);
    transactionRequestType.setAmount(captureDto.amount);

    const createRequest = new AuthorizeNet.APIContracts.CreateTransactionRequest();
    createRequest.setMerchantAuthentication(merchantAuthenticationType);
    createRequest.setTransactionRequest(transactionRequestType);

    return this.executeTransaction(createRequest);
  }

  async cancelAuthorization(transactionId: string): Promise<PaymentResponse> {
    const merchantAuthenticationType = new AuthorizeNet.APIContracts.MerchantAuthenticationType();
    merchantAuthenticationType.setName(this.apiLoginId);
    merchantAuthenticationType.setTransactionKey(this.transactionKey);

    const transactionRequestType = new AuthorizeNet.APIContracts.TransactionRequestType();
    transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.VOIDTRANSACTION);
    transactionRequestType.setRefTransId(transactionId);

    const createRequest = new AuthorizeNet.APIContracts.CreateTransactionRequest();
    createRequest.setMerchantAuthentication(merchantAuthenticationType);
    createRequest.setTransactionRequest(transactionRequestType);

    return this.executeTransaction(createRequest);
  }

  async processRefund(refundDto: RefundDto): Promise<PaymentResponse> {
    const merchantAuthenticationType = new AuthorizeNet.APIContracts.MerchantAuthenticationType();
    merchantAuthenticationType.setName(this.apiLoginId);
    merchantAuthenticationType.setTransactionKey(this.transactionKey);

    const creditCard = new AuthorizeNet.APIContracts.CreditCardType();
    creditCard.setCardNumber(refundDto.lastFourDigits);
    creditCard.setExpirationDate('XXXX');

    const paymentType = new AuthorizeNet.APIContracts.PaymentType();
    paymentType.setCreditCard(creditCard);

    const transactionRequestType = new AuthorizeNet.APIContracts.TransactionRequestType();
    transactionRequestType.setTransactionType(AuthorizeNet.APIContracts.TransactionTypeEnum.REFUNDTRANSACTION);
    transactionRequestType.setPayment(paymentType);
    transactionRequestType.setAmount(refundDto.amount);
    transactionRequestType.setRefTransId(refundDto.originalTransactionId);

    const createRequest = new AuthorizeNet.APIContracts.CreateTransactionRequest();
    createRequest.setMerchantAuthentication(merchantAuthenticationType);
    createRequest.setTransactionRequest(transactionRequestType);

    return this.executeTransaction(createRequest);
  }

  async createSubscription(subscriptionDto: SubscriptionDto): Promise<SubscriptionResponse> {
    const merchantAuthenticationType = new AuthorizeNet.APIContracts.MerchantAuthenticationType();
    merchantAuthenticationType.setName(this.apiLoginId);
    merchantAuthenticationType.setTransactionKey(this.transactionKey);

    const creditCard = new AuthorizeNet.APIContracts.CreditCardType();
    creditCard.setCardNumber(subscriptionDto.cardNumber);
    creditCard.setExpirationDate(subscriptionDto.expirationDate);
    creditCard.setCardCode(subscriptionDto.cvv);

    const paymentType = new AuthorizeNet.APIContracts.PaymentType();
    paymentType.setCreditCard(creditCard);

    const customerInfo = new AuthorizeNet.APIContracts.CustomerType();
    customerInfo.setEmail(subscriptionDto.email);

    const billTo = new AuthorizeNet.APIContracts.NameAndAddressType();
    billTo.setFirstName(subscriptionDto.firstName);
    billTo.setLastName(subscriptionDto.lastName);

    const customerProfileType = new AuthorizeNet.APIContracts.CustomerType();
    customerProfileType.setType(AuthorizeNet.APIContracts.CustomerTypeEnum.INDIVIDUAL);
    customerProfileType.setEmail(subscriptionDto.email);

    const interval = new AuthorizeNet.APIContracts.PaymentScheduleType.Interval();
    interval.setLength(subscriptionDto.intervalLength);
    interval.setUnit(AuthorizeNet.APIContracts.ARBSubscriptionUnitEnum.MONTHS);

    const paymentSchedule = new AuthorizeNet.APIContracts.PaymentScheduleType();
    paymentSchedule.setInterval(interval);
    paymentSchedule.setStartDate(subscriptionDto.startDate);
    paymentSchedule.setTotalOccurrences(subscriptionDto.totalOccurrences || 9999);
    paymentSchedule.setTrialOccurrences(0);

    const arbSubscription = new AuthorizeNet.APIContracts.ARBSubscriptionType();
    arbSubscription.setPaymentSchedule(paymentSchedule);
    arbSubscription.setAmount(subscriptionDto.amount);
    arbSubscription.setTrialAmount(10);
    arbSubscription.setCustomer()

    const subscriptionProfile = new AuthorizeNet.APIContracts.CustomerProfileBaseType();
    subscriptionProfile.setDescription(subscriptionDto.description);
    subscriptionProfile.setEmail(subscriptionDto.email);
    // subscriptionProfile.setType(AuthorizeNet.APIContracts.CustomerTypeEnum.INDIVIDUAL)

    arbSubscription.setCustomer(customerProfileType);
    arbSubscription.setBillTo(billTo);
    arbSubscription.setShipTo(billTo);
    arbSubscription.setPayment(paymentType);

    const createRequest = new AuthorizeNet.APIContracts.ARBCreateSubscriptionRequest();
    createRequest.setMerchantAuthentication(merchantAuthenticationType);
    createRequest.setSubscription(arbSubscription);

    return new Promise((resolve, reject) => {
      const ctrl = new AuthorizeNet.APIControllers.ARBCreateSubscriptionController(createRequest.getJSON());
      ctrl.setEnvironment(this.environment);
      
      ctrl.execute(() => {
        const apiResponse = ctrl.getResponse();
        const response = new AuthorizeNet.APIContracts.ARBCreateSubscriptionResponse(apiResponse);
        
        if (response.getMessages().getResultCode() === AuthorizeNet.APIContracts.MessageTypeEnum.OK) {
          resolve({
            success: true,
            subscriptionId: response.getSubscriptionId(),
            customerProfileId: response.getProfile()?.getCustomerProfileId(),
            paymentProfileId: response.getProfile()?.getPaymentProfileId()
          });
        } else {
          reject({
            success: false,
            errorCode: response.getMessages().getMessage()[0].getCode(),
            errorText: response.getMessages().getMessage()[0].getText()
          });
        }
      });
    });
  }

  private executeTransaction(createRequest: AuthorizeNet.APIContracts.CreateTransactionRequest): Promise<PaymentResponse> {
    return new Promise((resolve, reject) => {
      const ctrl = new AuthorizeNet.APIControllers.CreateTransactionController(createRequest.getJSON());
      ctrl.setEnvironment(this.environment);
      
      ctrl.execute(() => {
        const apiResponse = ctrl.getResponse();
        const response = new AuthorizeNet.APIContracts.CreateTransactionResponse(apiResponse);
        
        if (response.getMessages().getResultCode() === AuthorizeNet.APIContracts.MessageTypeEnum.OK) {
          const transactionResponse = response.getTransactionResponse();
          
          if (transactionResponse.getResponseCode() === '1') {
            resolve({
              success: true,
              transactionId: transactionResponse.getTransId(),
              authCode: transactionResponse.getAuthCode(),
              responseCode: transactionResponse.getResponseCode(),
              messageText: transactionResponse.getMessages().getMessage()[0].getDescription()
            });
          } else {
            reject({
              success: false,
              errorCode: transactionResponse.getErrors()?.getError()[0]?.getErrorCode() || transactionResponse.getResponseCode(),
              errorText: transactionResponse.getErrors()?.getError()[0]?.getErrorText() || 'Transaction declined'
            });
          }
        } else {
          const errorMessages = response.getMessages().getMessage();
          reject({
            success: false,
            errorCode: errorMessages[0].getCode(),
            errorText: errorMessages[0].getText()
          });
        }
      });
    });
  }

  handleTransactionResponse(responseCode: string): any {
    switch (responseCode) {
      case '1':
        return { status: 'approved' };
      case '2':
        throw new BadRequestException('Transaction declined');
      case '3':
        throw new BadRequestException('Transaction error');
      case '4':
        return { status: 'held_for_review' };
      default:
        throw new InternalServerErrorException('Unknown response code');
    }
  }

  private getCardType(cardNumber: string): string {
    const cleanNumber = cardNumber.replace(/\D/g, '');
    
    if (cleanNumber.startsWith('4')) {
      return 'visa';
    } else if (/^5[1-5]/.test(cleanNumber) || /^2[2-7]/.test(cleanNumber)) {
      return 'mastercard';
    } else if (/^3[47]/.test(cleanNumber)) {
      return 'amex';
    } else if (/^6011|^644|^65/.test(cleanNumber)) {
      return 'discover';
    } else {
      return 'unknown';
    }
  }
}