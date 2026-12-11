import { z } from "zod";
import { roleCodeSchema } from "../domain/role-code.enum.js";

/**
 * Contracts of backend/src/modules/auth. Field names follow the backend DTO
 * classes. The backend uses a ValidationPipe with forbidNonWhitelisted, so a
 * request with any extra field is rejected: send exactly these fields.
 */

/** Password length limits for login. */
export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_LENGTH = 16;

const passwordSchema = z
  .string()
  .min(MIN_PASSWORD_LENGTH)
  .max(MAX_PASSWORD_LENGTH);

/** How long a session lasts when the user ticks "Remember me". The backend signs it, the web keeps it. */
export const REMEMBERED_SESSION_SECONDS = 7 * 24 * 60 * 60;

/** POST auth/login. `identifier` is an email or a username. `rememberMe` asks for a 7 day session. */
export const loginRequestSchema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: passwordSchema,
  rememberMe: z.boolean().optional(),
});
export type LoginRequestDto = z.infer<typeof loginRequestSchema>;

/** POST auth/password-reset-requests. The answer is the same whether or not an account exists. */
export const passwordResetRequestSchema = z.object({
  email: z.string().trim().max(254).pipe(z.email()),
});
export type PasswordResetRequestDto = z.infer<
  typeof passwordResetRequestSchema
>;

/** POST auth/password-resets. `token` comes from the link in the reset mail. */
export const passwordResetSchema = z
  .object({
    token: z.string().min(1).max(4096),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((body) => body.password === body.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });
export type PasswordResetDto = z.infer<typeof passwordResetSchema>;

/** POST auth/refresh-token. Works only while the access token has not expired. */
export const refreshTokenRequestSchema = z.object({
  accessToken: z.string().min(1).max(4096),
});
export type RefreshTokenRequestDto = z.infer<typeof refreshTokenRequestSchema>;

/** Response of auth/login and auth/refresh-token. `expiresIn` is in seconds. */
export const authTokenResponseSchema = z.object({
  accessToken: z.string().min(1),
  expiresIn: z.number().int().positive(),
});
export type AuthTokenResponseDto = z.infer<typeof authTokenResponseSchema>;

/**
 * GET auth/me. The account, its role, and the name and company of its employee record.
 * `employeeCode`, `firstName`, `lastName`, and `company` are null for an account with no
 * employee record. A backend that sends no `company` reads as null.
 */
export const currentUserDtoSchema = z.object({
  userId: z.string(),
  email: z.string().nullable(),
  username: z.string().nullable(),
  role: roleCodeSchema,
  employeeCode: z.string().nullable(),
  firstName: z.string().nullable(),
  lastName: z.string().nullable(),
  company: z.string().nullable().default(null),
});
export type CurrentUserDto = z.infer<typeof currentUserDtoSchema>;
