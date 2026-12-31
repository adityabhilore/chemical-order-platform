// How each kind of email is named in the Admin Panel (keys = NotificationType in the database).
export const NOTIFICATION_TYPES = Object.freeze([
  { value: 'ORDER_REQUEST_CUSTOMER', label: 'Request received (to customer)' },
  { value: 'ORDER_REQUEST_ADMIN', label: 'New request (to team)' },
  { value: 'ORDER_CANCELLED_ADMIN', label: 'Cancelled by customer (to team)' },
  { value: 'ORDER_STATUS_CUSTOMER', label: 'Status update (to customer)' },
  { value: 'ACCOUNT_EMAIL_VERIFICATION', label: 'Confirm email link' },
  { value: 'ACCOUNT_PASSWORD_RESET', label: 'Password reset link' },
  { value: 'ENQUIRY_ADMIN', label: 'New enquiry (to team)' },
  { value: 'ENQUIRY_CUSTOMER', label: 'Enquiry received (to sender)' },
]);

export const notificationTypeLabel = (type) =>
  NOTIFICATION_TYPES.find((entry) => entry.value === type)?.label ?? type;

/** Order and enquiry emails are rebuilt from the saved record, so a failed one can be sent again. */
const RETRYABLE = new Set([
  'ORDER_REQUEST_CUSTOMER',
  'ORDER_REQUEST_ADMIN',
  'ORDER_CANCELLED_ADMIN',
  'ENQUIRY_ADMIN',
  'ENQUIRY_CUSTOMER',
]);
export const isRetryableType = (type) => RETRYABLE.has(type);

export const NOTIFICATION_STATUSES = Object.freeze([
  { value: 'FAILED', label: 'Failed' },
  { value: 'SENT', label: 'Sent' },
  { value: 'PENDING', label: 'Sending' },
]);
