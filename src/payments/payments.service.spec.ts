import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { BadRequestException, InternalServerErrorException } from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { PurchaseDto } from './dto/purchase.dto';
import { AuthorizeDto } from './dto/authorize.dto';
import { CaptureDto } from './dto/capture.dto';
import { RefundDto } from './dto/refund.dto';
import { SubscriptionDto } from './dto/subscription.dto';
import { IdempotencyUtil } from '../common/utils/idempotency.util';

// Mock the authorizenet module
jest.mock('authorizenet', () => ({
  Constants: {
    endpoint: {
      sandbox: 'https://apitest.authorize.net/xml/v1/request.api',
      production: 'https://api.authorize.net/xml/v1/request.api'
    }
  },
  APIContracts: {
    MerchantAuthenticationType: jest.fn().mockImplementation(() => ({
      setName: jest.fn(),
      setTransactionKey: jest.fn()
    })),
    CreditCardType: jest.fn().mockImplementation(() => ({
      setCardNumber: jest.fn(),
      setExpirationDate: jest.fn(),
      setCardCode: jest.fn()
    })),
    PaymentType: jest.fn().mockImplementation(() => ({
      setCreditCard: jest.fn()
    })),
    TransactionRequestType: jest.fn().mockImplementation(() => ({
      setTransactionType: jest.fn(),
      setPayment: jest.fn(),
      setAmount: jest.fn(),
      setMerchantDescriptor: jest.fn(),
      setCustomer: jest.fn(),
      setRefTransId: jest.fn()
    })),
    CustomerDataType: jest.fn().mockImplementation(() => ({
      setType: jest.fn(),
      setEmail: jest.fn()
    })),
    CreateTransactionRequest: jest.fn().mockImplementation(() => ({
      setMerchantAuthentication: jest.fn(),
      setTransactionRequest: jest.fn(),
      getJSON: jest.fn().mockReturnValue({})
    })),
    CreateTransactionResponse: jest.fn().mockImplementation((response) => ({
      getMessages: jest.fn().mockReturnValue({
        getResultCode: jest.fn().mockReturnValue('Ok')
      }),
      getTransactionResponse: jest.fn().mockReturnValue({
        getResponseCode: jest.fn().mockReturnValue('1'),
        getTransId: jest.fn().mockReturnValue('12345'),
        getAuthCode: jest.fn().mockReturnValue('ABC123'),
        getMessages: jest.fn().mockReturnValue({
          getMessage: jest.fn().mockReturnValue([{
            getDescription: jest.fn().mockReturnValue('Transaction successful')
          }])
        }),
        getErrors: jest.fn().mockReturnValue({
          getError: jest.fn().mockReturnValue([{
            getErrorCode: jest.fn().mockReturnValue('27'),
            getErrorText: jest.fn().mockReturnValue('Transaction declined')
          }])
        })
      })
    })),
    TransactionTypeEnum: {
      AUTHCAPTURETRANSACTION: 'authCaptureTransaction',
      AUTHONLYTRANSACTION: 'authOnlyTransaction',
      PRIORAUTHCAPTURETRANSACTION: 'priorAuthCaptureTransaction',
      VOIDTRANSACTION: 'voidTransaction',
      REFUNDTRANSACTION: 'refundTransaction'
    },
    CustomerTypeEnum: {
      INDIVIDUAL: 'individual'
    },
    MessageTypeEnum: {
      OK: 'Ok',
      ERROR: 'Error'
    },
    ARBCreateSubscriptionRequest: jest.fn().mockImplementation(() => ({
      setMerchantAuthentication: jest.fn(),
      setSubscription: jest.fn(),
      getJSON: jest.fn().mockReturnValue({})
    })),
    ARBCreateSubscriptionResponse: jest.fn().mockImplementation(() => ({
      getMessages: jest.fn().mockReturnValue({
        getResultCode: jest.fn().mockReturnValue('Ok'),
        getMessage: jest.fn().mockReturnValue([{
          getCode: jest.fn().mockReturnValue('I00001'),
          getText: jest.fn().mockReturnValue('Subscription created successfully')
        }])
      }),
      getSubscriptionId: jest.fn().mockReturnValue('SUB123'),
      getProfile: jest.fn().mockReturnValue({
        getCustomerProfileId: jest.fn().mockReturnValue('CUST123'),
        getPaymentProfileId: jest.fn().mockReturnValue('PAY123')
      })
    })),
    ARBSubscriptionType: jest.fn().mockImplementation(() => ({
      setPaymentSchedule: jest.fn(),
      setAmount: jest.fn(),
      setTrialAmount: jest.fn(),
      setCustomer: jest.fn(),
      setBillTo: jest.fn(),
      setShipTo: jest.fn(),
      setPayment: jest.fn()
    })),
    PaymentScheduleType: Object.assign(
      jest.fn().mockImplementation(() => ({
        setInterval: jest.fn(),
        setStartDate: jest.fn(),
        setTotalOccurrences: jest.fn(),
        setTrialOccurrences: jest.fn()
      })), 
      {
        Interval: jest.fn().mockImplementation(() => ({
          setLength: jest.fn(),
          setUnit: jest.fn()
        }))
      }
    ),
    CustomerType: jest.fn().mockImplementation(() => ({
      setEmail: jest.fn(),
      setType: jest.fn()
    })),
    NameAndAddressType: jest.fn().mockImplementation(() => ({
      setFirstName: jest.fn(),
      setLastName: jest.fn()
    })),
    ARBSubscriptionUnitEnum: {
      MONTHS: 'months'
    }
  },
  APIControllers: {
    CreateTransactionController: jest.fn().mockImplementation(() => ({
      setEnvironment: jest.fn(),
      execute: jest.fn((callback) => {
        callback();
      }),
      getResponse: jest.fn().mockReturnValue({})
    })),
    ARBCreateSubscriptionController: jest.fn().mockImplementation(() => ({
      setEnvironment: jest.fn(),
      execute: jest.fn((callback) => {
        callback();
      }),
      getResponse: jest.fn().mockReturnValue({})
    }))
  }
}));

// Mock IdempotencyUtil
jest.mock('../common/utils/idempotency.util');

describe('PaymentsService', () => {
  let service: PaymentsService;
  let configService: ConfigService;
  let mockIdempotencyUtil: jest.Mocked<typeof IdempotencyUtil>;

  const mockConfig = {
    AUTHORIZENET_API_LOGIN_ID: 'test_login_id',
    AUTHORIZENET_TRANSACTION_KEY: 'test_transaction_key',
    AUTHORIZENET_ENVIRONMENT: 'sandbox'
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentsService,
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => mockConfig[key])
          }
        }
      ]
    }).compile();

    service = module.get<PaymentsService>(PaymentsService);
    configService = module.get<ConfigService>(ConfigService);
    mockIdempotencyUtil = IdempotencyUtil as jest.Mocked<typeof IdempotencyUtil>;

    // Reset mocks
    jest.clearAllMocks();
  });

  describe('Service Initialization', () => {
    it('should be defined', () => {
      expect(service).toBeDefined();
    });

    it('should initialize with correct configuration', () => {
      expect(configService.get).toHaveBeenCalledWith('AUTHORIZENET_API_LOGIN_ID');
      expect(configService.get).toHaveBeenCalledWith('AUTHORIZENET_TRANSACTION_KEY');
      expect(configService.get).toHaveBeenCalledWith('AUTHORIZENET_ENVIRONMENT');
    });
  });

  describe('processPurchase', () => {
    const validPurchaseDto: PurchaseDto = {
      cardNumber: '4111111111111111',
      expirationDate: '12/25',
      cvv: '123',
      amount: 10.50,
      description: 'Test Purchase',
      email: 'test@example.com'
    };

    beforeEach(() => {
      mockIdempotencyUtil.generateIdempotencyKey.mockReturnValue('test_key_123');
      mockIdempotencyUtil.checkDuplicateRequest.mockResolvedValue({ isDuplicate: false });
      mockIdempotencyUtil.storeRequestResult.mockImplementation();
    });

    it('should process valid purchase successfully', async () => {
      const result = await service.processPurchase(validPurchaseDto);

      expect(result).toEqual({
        success: true,
        transactionId: '12345',
        authCode: 'ABC123',
        responseCode: '1',
        messageText: 'Transaction successful'
      });

      expect(mockIdempotencyUtil.generateIdempotencyKey).toHaveBeenCalledWith(validPurchaseDto);
      expect(mockIdempotencyUtil.checkDuplicateRequest).toHaveBeenCalledWith('test_key_123');
      expect(mockIdempotencyUtil.storeRequestResult).toHaveBeenCalledWith('test_key_123', expect.any(Object));
    });

    it('should return cached result for duplicate request', async () => {
      const cachedResult = {
        success: true,
        transactionId: '67890',
        authCode: 'XYZ789'
      };

      mockIdempotencyUtil.checkDuplicateRequest.mockResolvedValue({
        isDuplicate: true,
        result: cachedResult
      });

      const result = await service.processPurchase(validPurchaseDto);

      expect(result).toEqual(cachedResult);
      expect(mockIdempotencyUtil.storeRequestResult).not.toHaveBeenCalled();
    });

    it('should handle declined transaction', async () => {
      const AuthorizeNet = require('authorizenet');
      const mockController = AuthorizeNet.APIControllers.CreateTransactionController();
      const mockResponse = new AuthorizeNet.APIContracts.CreateTransactionResponse();
      
      // Mock declined transaction
      mockResponse.getTransactionResponse().getResponseCode.mockReturnValue('2');
      mockController.getResponse.mockReturnValue({});

      try {
        await service.processPurchase(validPurchaseDto);
      } catch (error) {
        expect(error).toEqual({
          success: false,
          errorCode: '27',
          errorText: 'Transaction declined'
        });
      }
    });

    it('should handle network errors', async () => {
      const AuthorizeNet = require('authorizenet');
      const mockController = AuthorizeNet.APIControllers.CreateTransactionController();
      
      mockController.execute.mockImplementation((callback) => {
        throw new Error('Network timeout');
      });

      await expect(service.processPurchase(validPurchaseDto)).rejects.toThrow('Network timeout');
    });
  });

  describe('authorizePayment', () => {
    const validAuthorizeDto: AuthorizeDto = {
      cardNumber: '4111111111111111',
      expirationDate: '12/25',
      cvv: '123',
      amount: 25.00,
      description: 'Test Authorization',
      email: 'test@example.com'
    };

    it('should process authorization successfully', async () => {
      const result = await service.authorizePayment(validAuthorizeDto);

      expect(result).toEqual({
        success: true,
        transactionId: '12345',
        authCode: 'ABC123',
        responseCode: '1',
        messageText: 'Transaction successful'
      });
    });

    it('should set correct transaction type for authorization', async () => {
      const AuthorizeNet = require('authorizenet');
      const mockTransactionRequest = new AuthorizeNet.APIContracts.TransactionRequestType();

      await service.authorizePayment(validAuthorizeDto);

      expect(mockTransactionRequest.setTransactionType).toHaveBeenCalledWith(
        AuthorizeNet.APIContracts.TransactionTypeEnum.AUTHONLYTRANSACTION
      );
    });
  });

  describe('capturePayment', () => {
    const validCaptureDto: CaptureDto = {
      originalTransactionId: '12345',
      amount: 25.00
    };

    it('should process capture successfully', async () => {
      const result = await service.capturePayment(validCaptureDto);

      expect(result).toEqual({
        success: true,
        transactionId: '12345',
        authCode: 'ABC123',
        responseCode: '1',
        messageText: 'Transaction successful'
      });
    });

    it('should set correct transaction type and reference ID for capture', async () => {
      const AuthorizeNet = require('authorizenet');
      const mockTransactionRequest = new AuthorizeNet.APIContracts.TransactionRequestType();

      await service.capturePayment(validCaptureDto);

      expect(mockTransactionRequest.setTransactionType).toHaveBeenCalledWith(
        AuthorizeNet.APIContracts.TransactionTypeEnum.PRIORAUTHCAPTURETRANSACTION
      );
      expect(mockTransactionRequest.setRefTransId).toHaveBeenCalledWith('12345');
    });
  });

  describe('cancelAuthorization', () => {
    const transactionId = '12345';

    it('should cancel authorization successfully', async () => {
      const result = await service.cancelAuthorization(transactionId);

      expect(result).toEqual({
        success: true,
        transactionId: '12345',
        authCode: 'ABC123',
        responseCode: '1',
        messageText: 'Transaction successful'
      });
    });

    it('should set correct transaction type for void', async () => {
      const AuthorizeNet = require('authorizenet');
      const mockTransactionRequest = new AuthorizeNet.APIContracts.TransactionRequestType();

      await service.cancelAuthorization(transactionId);

      expect(mockTransactionRequest.setTransactionType).toHaveBeenCalledWith(
        AuthorizeNet.APIContracts.TransactionTypeEnum.VOIDTRANSACTION
      );
      expect(mockTransactionRequest.setRefTransId).toHaveBeenCalledWith(transactionId);
    });
  });

  describe('processRefund', () => {
    const validRefundDto: RefundDto = {
      originalTransactionId: '12345',
      amount: 10.50,
      lastFourDigits: '1111'
    };

    it('should process full refund successfully', async () => {
      const result = await service.processRefund(validRefundDto);

      expect(result).toEqual({
        success: true,
        transactionId: '12345',
        authCode: 'ABC123',
        responseCode: '1',
        messageText: 'Transaction successful'
      });
    });

    it('should process partial refund successfully', async () => {
      const partialRefundDto: RefundDto = {
        ...validRefundDto,
        amount: 5.25
      };

      const result = await service.processRefund(partialRefundDto);

      expect(result.success).toBe(true);
    });

    it('should set correct payment details for refund', async () => {
      const AuthorizeNet = require('authorizenet');
      const mockCreditCard = new AuthorizeNet.APIContracts.CreditCardType();
      const mockTransactionRequest = new AuthorizeNet.APIContracts.TransactionRequestType();

      await service.processRefund(validRefundDto);

      expect(mockCreditCard.setCardNumber).toHaveBeenCalledWith('1111');
      expect(mockCreditCard.setExpirationDate).toHaveBeenCalledWith('XXXX');
      expect(mockTransactionRequest.setTransactionType).toHaveBeenCalledWith(
        AuthorizeNet.APIContracts.TransactionTypeEnum.REFUNDTRANSACTION
      );
    });
  });

  describe('createSubscription', () => {
    const validSubscriptionDto: SubscriptionDto = {
      cardNumber: '4111111111111111',
      expirationDate: '12/25',
      cvv: '123',
      amount: 29.99,
      description: 'Monthly Subscription',
      email: 'subscriber@example.com',
      firstName: 'John',
      lastName: 'Doe',
      intervalLength: 1,
      startDate: '2025-01-01',
      totalOccurrences: 12
    };

    it('should create subscription successfully', async () => {
      const result = await service.createSubscription(validSubscriptionDto);

      expect(result).toEqual({
        success: true,
        subscriptionId: 'SUB123',
        customerProfileId: 'CUST123',
        paymentProfileId: 'PAY123'
      });
    });

    it('should set up subscription with correct parameters', async () => {
      const AuthorizeNet = require('authorizenet');
      const mockSubscription = new AuthorizeNet.APIContracts.ARBSubscriptionType();
      const mockInterval = new AuthorizeNet.APIContracts.PaymentScheduleType.Interval();

      await service.createSubscription(validSubscriptionDto);

      expect(mockInterval.setLength).toHaveBeenCalledWith(1);
      expect(mockInterval.setUnit).toHaveBeenCalledWith(
        AuthorizeNet.APIContracts.ARBSubscriptionUnitEnum.MONTHS
      );
      expect(mockSubscription.setAmount).toHaveBeenCalledWith(29.99);
    });

    it('should handle subscription creation error', async () => {
      const AuthorizeNet = require('authorizenet');
      const mockResponse = new AuthorizeNet.APIContracts.ARBCreateSubscriptionResponse();
      
      mockResponse.getMessages().getResultCode.mockReturnValue('Error');
      mockResponse.getMessages().getMessage.mockReturnValue([{
        getCode: jest.fn().mockReturnValue('E00013'),
        getText: jest.fn().mockReturnValue('Invalid subscription data')
      }]);

      const mockController = AuthorizeNet.APIControllers.ARBCreateSubscriptionController();
      mockController.getResponse.mockReturnValue({});

      try {
        await service.createSubscription(validSubscriptionDto);
      } catch (error) {
        expect(error).toEqual({
          success: false,
          errorCode: 'E00013',
          errorText: 'Invalid subscription data'
        });
      }
    });
  });

  describe('handleTransactionResponse', () => {
    it('should handle approved response', () => {
      const result = service.handleTransactionResponse('1');
      expect(result).toEqual({ status: 'approved' });
    });

    it('should throw BadRequestException for declined response', () => {
      expect(() => service.handleTransactionResponse('2')).toThrow(BadRequestException);
      expect(() => service.handleTransactionResponse('2')).toThrow('Transaction declined');
    });

    it('should throw BadRequestException for error response', () => {
      expect(() => service.handleTransactionResponse('3')).toThrow(BadRequestException);
      expect(() => service.handleTransactionResponse('3')).toThrow('Transaction error');
    });

    it('should handle held for review response', () => {
      const result = service.handleTransactionResponse('4');
      expect(result).toEqual({ status: 'held_for_review' });
    });

    it('should throw InternalServerErrorException for unknown response', () => {
      expect(() => service.handleTransactionResponse('999')).toThrow(InternalServerErrorException);
      expect(() => service.handleTransactionResponse('999')).toThrow('Unknown response code');
    });
  });

  describe('Error Handling', () => {
    const validPurchaseDto: PurchaseDto = {
      cardNumber: '4111111111111111',
      expirationDate: '12/25',
      cvv: '123',
      amount: 10.50,
      description: 'Test Purchase',
      email: 'test@example.com'
    };

    beforeEach(() => {
      mockIdempotencyUtil.generateIdempotencyKey.mockReturnValue('test_key_123');
      mockIdempotencyUtil.checkDuplicateRequest.mockResolvedValue({ isDuplicate: false });
    });

    it('should handle API response errors', async () => {
      const AuthorizeNet = require('authorizenet');
      const mockResponse = new AuthorizeNet.APIContracts.CreateTransactionResponse();
      
      mockResponse.getMessages().getResultCode.mockReturnValue('Error');
      mockResponse.getMessages().getMessage.mockReturnValue([{
        getCode: jest.fn().mockReturnValue('E00013'),
        getText: jest.fn().mockReturnValue('Invalid request')
      }]);

      const mockController = AuthorizeNet.APIControllers.CreateTransactionController();
      mockController.getResponse.mockReturnValue({});

      try {
        await service.processPurchase(validPurchaseDto);
      } catch (error) {
        expect(error).toEqual({
          success: false,
          errorCode: 'E00013',
          errorText: 'Invalid request'
        });
      }
    });

    it('should handle missing configuration', () => {
      const invalidConfigService = {
        get: jest.fn().mockReturnValue(undefined)
      };

      expect(() => {
        new PaymentsService(invalidConfigService as any);
      }).not.toThrow(); // Service should handle undefined gracefully with || ''
    });
  });
});