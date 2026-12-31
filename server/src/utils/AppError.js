// An error we throw on purpose, with an HTTP status and a safe message for the client.
// Anything that is NOT an AppError is treated as an unexpected bug (500) and its
// details are hidden from the client in production.
export class AppError extends Error {
  /**
   * @param {number} statusCode HTTP status, e.g. 400, 404
   * @param {string} message    Safe, human-readable message shown to the client
   * @param {object} [options]
   * @param {string} [options.code]    Stable machine-readable code, e.g. 'VALIDATION_ERROR'
   * @param {unknown} [options.details] Extra safe info, e.g. field errors
   */
  constructor(statusCode, message, { code, details } = {}) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code ?? 'ERROR';
    this.details = details;
  }
}
