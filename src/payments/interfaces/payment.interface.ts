export interface PaymentResponse {
  success: boolean;
  transactionId?: string;
  authCode?: string;
  responseCode?: string;
  messageText?: string;
  errorCode?: string;
  errorText?: string;
}

export interface SubscriptionResponse {
  success: boolean;
  subscriptionId?: string;
  customerProfileId?: string;
  paymentProfileId?: string;
  errorCode?: string;
  errorText?: string;
}