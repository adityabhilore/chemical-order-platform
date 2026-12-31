// Shared between client and server.
export * from './schemas/auth.js';
export * from './schemas/catalogue.js';
export * from './schemas/account.js';
export * from './schemas/adminOrders.js';
export * from './schemas/content.js';
export * from './constants/account.js';
export * from './constants/catalogue.js';
export * from './constants/content.js';

/** User roles (match the Role enum in server/prisma/schema.prisma). */
export const ROLES = Object.freeze({ ADMIN: 'ADMIN', CUSTOMER: 'CUSTOMER' });
