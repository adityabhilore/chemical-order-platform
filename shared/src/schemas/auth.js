// Validation rules for login and registration, used by BOTH the browser (instant
// inline errors) and the server (the real check: never trust the browser).
import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_BYTES = 72; // bcrypt ignores anything longer

const byteLength = (value) => new TextEncoder().encode(value).length;

export const emailSchema = z
  .string({ error: 'Enter your email address' })
  .trim()
  .min(1, 'Enter your email address')
  .max(254, 'Email address is too long')
  .toLowerCase()
  .pipe(z.email('Enter a valid email address'));

/** Strength rules for NEW passwords (registration). Login accepts any password. */
export const newPasswordSchema = z
  .string({ error: 'Choose a password' })
  .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters`)
  .refine((value) => byteLength(value) <= PASSWORD_MAX_BYTES, 'Password is too long')
  .refine(
    (value) => /[A-Za-z]/.test(value) && /\d/.test(value),
    'Include at least one letter and one number',
  );

/** Indian mobile number. Accepts "+91 98765 43210", "098765-43210", … and stores "9876543210". */
export const indianMobileSchema = z
  .string({ error: 'Enter your mobile number' })
  .trim()
  .min(1, 'Enter your mobile number')
  .transform((value) =>
    value.replace(/[\s()-]/g, '').replace(/^(?:\+91|0091|91(?=\d{10}$)|0(?=\d{10}$))/, ''),
  )
  .pipe(z.string().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit Indian mobile number'));

/** GSTIN: optional; when given it must be the 15-character format, e.g. 27AAPFU0939F1ZV. */
export const optionalGstinSchema = z.preprocess(
  (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
  z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, 'Enter a valid 15-character GSTIN')
    .optional(),
);

export const personNameSchema = z
  .string({ error: 'Enter your full name' })
  .trim()
  .min(2, 'Enter your full name')
  .max(100, 'Name is too long');

export const companyNameSchema = z
  .string({ error: 'Enter your company name' })
  .trim()
  .min(2, 'Enter your company name')
  .max(200, 'Company name is too long');

/** POST /auth/register: what the server accepts. */
export const registerSchema = z.object({
  name: personNameSchema,
  companyName: companyNameSchema,
  email: emailSchema,
  phone: indianMobileSchema,
  gstin: optionalGstinSchema,
  password: newPasswordSchema,
});

/** Registration form in the browser: the same rules plus "confirm password". */
export const registerFormSchema = registerSchema
  .extend({
    confirmPassword: z.string({ error: 'Confirm your password' }).min(1, 'Confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

const passwordInput = (message) =>
  z.string({ error: message }).min(1, message).max(200, 'Password is too long');

const changePasswordFields = z.object({
  currentPassword: passwordInput('Enter your current password'),
  newPassword: newPasswordSchema,
});
const differentPassword = [
  (data) => data.newPassword !== data.currentPassword,
  { path: ['newPassword'], message: 'Choose a password different from your current one' },
];

/** POST /auth/change-password (logged in) */
export const changePasswordSchema = changePasswordFields.refine(...differentPassword);

/** Change password form in the browser: the same rules plus "confirm password". */
export const changePasswordFormSchema = changePasswordFields
  .extend({ confirmPassword: passwordInput('Confirm your new password') })
  .refine(...differentPassword)
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Passwords do not match',
  });

/** POST /auth/login */
export const loginSchema = z.object({
  email: emailSchema,
  password: passwordInput('Enter your password'),
});
