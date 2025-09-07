export const WEBHOOK_EVENTS = {
  NET_PAYMENT_SUCCESS: 'net.payment.authcapture.succeeded',
  NET_PAYMENT_FAILED: 'net.payment.authcapture.failed',
  NET_REFUND_SUCCESS: 'net.refund.succeeded',
  NET_REFUND_FAILED: 'net.refund.failed',
  NET_SUBSCRIPTION_CREATED: 'net.subscription.created',
  NET_SUBSCRIPTION_CANCELLED: 'net.subscription.cancelled'
};

export const TEST_CARDS = {
  VISA: '4111111111111111',
  MASTERCARD: '5424000000000015',
  AMEX: '378282246310005',
  DISCOVER: '6011111111111117'
};