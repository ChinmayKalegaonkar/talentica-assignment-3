export interface WebhookPayload {
  notificationId: string;
  eventType: string;
  eventDate: string;
  webhookId: string;
  payload: {
    responseCode: number;
    authCode?: string;
    avsResponse?: string;
    authAmount: number;
    entityName: string;
    id: string;
  };
}