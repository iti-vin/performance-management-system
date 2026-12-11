import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from "@nestjs/swagger";
import { Test } from "@nestjs/testing";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { AuthService } from "../services/auth.service.js";
import { AccountRegistrationService } from "../services/account-registration.service.js";
import { PasswordResetService } from "../services/password-reset.service.js";
import { AuthController } from "./auth.controller.js";
import { LoginLockedException } from "../services/login-lock.js";
import type { Request } from "express";
import { RATE_LIMIT_POLICY } from "../../../common/rate-limit/rate-limit.decorator.js";

describe("AuthController rate limits", () => {
  it.each([
    ["login", "login"],
    ["refreshToken", "refresh"],
    ["me", "session"],
    ["requestPasswordReset", "password-reset-request"],
  ] as const)("limits %s by the %s policy", (method, policy) => {
    expect(Reflect.getMetadata(RATE_LIMIT_POLICY, AuthController.prototype[method])).toBe(policy);
  });
});

describe("AuthController locked login", () => {
  it("sends the seconds of the lock in Retry-After", async () => {
    const setHeader = vi.fn();
    const auth = { login: vi.fn().mockRejectedValue(new LoginLockedException(900)) };
    const controller = new AuthController(auth as unknown as AuthService, {} as PasswordResetService);
    const request = { res: { setHeader }, socket: { remoteAddress: "127.0.0.1" } } as unknown as Request;

    await expect(controller.login({ identifier: "janedoe", password: "wrong-password" }, request)).rejects.toThrow(
      LoginLockedException,
    );
    expect(setHeader).toHaveBeenCalledWith("Retry-After", "900");
  });
});

describe("AuthController password reset", () => {
  const passwordReset = { request: vi.fn(), reset: vi.fn() };
  const controller = new AuthController({} as AuthService, passwordReset as unknown as PasswordResetService);
  const request = { socket: { remoteAddress: "127.0.0.1" } } as unknown as Request;
  const statusOf = (method: "requestPasswordReset" | "resetPassword") =>
    Reflect.getMetadata("__httpCode__", AuthController.prototype[method]) as number;

  it("answers 202 with words that fit any address", async () => {
    await expect(controller.requestPasswordReset({ email: "jane@example.com" })).resolves.toEqual({
      message: "If that email has an account, a reset link is on its way.",
    });
    expect(passwordReset.request).toHaveBeenCalledWith("jane@example.com");
    expect(statusOf("requestPasswordReset")).toBe(202);
  });

  it("sets the password with the token of the link", async () => {
    const body = { token: "t", password: "new-password", confirmPassword: "new-password" };

    await expect(controller.resetPassword(body, request)).resolves.toEqual({ message: "Password updated." });
    expect(passwordReset.reset).toHaveBeenCalledWith("t", "new-password");
    expect(statusOf("resetPassword")).toBe(200);
  });
});

describe("Auth token response documentation", () => {
  let document: OpenAPIObject;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: {} },
        { provide: AccountRegistrationService, useValue: {} },
        { provide: PasswordResetService, useValue: {} },
      ],
    }).compile();
    const app = moduleRef.createNestApplication();
    try {
      await app.init();
      document = SwaggerModule.createDocument(app, new DocumentBuilder().setTitle("Auth").build());
    } finally {
      await app.close();
    }
  });

  it.each(["/auth/login", "/auth/refresh-token"])("documents the token fields for %s", (path) => {
    const response = document.paths[path]?.post?.responses?.["200"];
    const schema = response && "content" in response ? response.content?.["application/json"]?.schema : undefined;
    if (!schema || !("$ref" in schema)) {
      throw new Error(`Expected a response schema for ${path}`);
    }

    const schemaName = schema.$ref.split("/").at(-1) ?? "";
    const token = document.components?.schemas?.[schemaName];
    expect(token).toMatchObject({
      properties: {
        accessToken: { type: "string" },
        expiresIn: { type: "number" },
      },
    });
    expect(Object.keys(token && "properties" in token ? (token.properties ?? {}) : {}).sort()).toEqual([
      "accessToken",
      "expiresIn",
    ]);
  });
});
