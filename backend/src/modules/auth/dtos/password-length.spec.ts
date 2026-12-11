import { BadRequestException, ValidationPipe } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { LoginDto } from "./login.dto.js";
import { PasswordResetRequestDto, ResetPasswordDto } from "./password-reset.dto.js";

describe.each([
  { route: "login", dto: LoginDto, fields: { identifier: "janedoe" } },
  { route: "password reset", dto: ResetPasswordDto, fields: { token: "link-token" } },
])("$route password length", ({ dto, fields }) => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });

  function validatePassword(length: number) {
    const password = "a".repeat(length);
    const body = dto === LoginDto ? { ...fields, password } : { ...fields, password, confirmPassword: password };
    return pipe.transform(body, { type: "body", metatype: dto });
  }

  it.each([8, 16])("accepts %i characters", async (length) => {
    await expect(validatePassword(length)).resolves.toMatchObject({ password: "a".repeat(length) });
  });

  it.each([7, 17])("rejects %i characters", async (length) => {
    await expect(validatePassword(length)).rejects.toThrow(BadRequestException);
  });

  const validBody = dto === LoginDto
    ? { ...fields, password: "password123" }
    : { ...fields, password: "password123", confirmPassword: "password123" };

  it.each(Object.keys(fields))("rejects an empty or whitespace-only %s", async (field) => {
    for (const value of ["", " \t\n "]) {
      await expect(
        pipe.transform({ ...validBody, [field]: value }, { type: "body", metatype: dto }),
      ).rejects.toThrow(BadRequestException);
    }
  });

  it("trims credential identifiers before passing them to the service", async () => {
    const paddedFields = Object.fromEntries(
      Object.entries(fields).map(([field, value]) => [field, `  ${value}  `]),
    );
    await expect(
      pipe.transform({ ...validBody, ...paddedFields }, { type: "body", metatype: dto }),
    ).resolves.toMatchObject(fields);
  });
});

describe("remember me and password reset bodies", () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });
  const check = (metatype: new () => object, body: object) => pipe.transform(body, { type: "body", metatype });
  const login = { identifier: "janedoe", password: "fixture-pass" };

  it("takes rememberMe as a boolean only", async () => {
    await expect(check(LoginDto, { ...login, rememberMe: true })).resolves.toMatchObject({ rememberMe: true });
    await expect(check(LoginDto, { ...login, rememberMe: "yes" })).rejects.toThrow(BadRequestException);
  });

  it("takes one email address for a reset request", async () => {
    await expect(check(PasswordResetRequestDto, { email: "  jane@example.com " })).resolves.toMatchObject({
      email: "jane@example.com",
    });
    for (const email of ["", "jane", `${"a".repeat(250)}@example.com`, ["a@b.co"]]) {
      await expect(check(PasswordResetRequestDto, { email })).rejects.toThrow(BadRequestException);
    }
  });

  it("needs the new password twice", async () => {
    await expect(
      check(ResetPasswordDto, { token: "t", password: "fixture-pass", confirmPassword: "fixture-pasS" }),
    ).rejects.toThrow(BadRequestException);
  });
});

describe("login identifier length", () => {
  const pipe = new ValidationPipe({ whitelist: true, transform: true, forbidNonWhitelisted: true });
  const metadata = { type: "body", metatype: LoginDto } as const;

  it("accepts 254 characters after trimming", async () => {
    const identifier = "a".repeat(254);
    await expect(
      pipe.transform({ identifier: ` ${identifier} `, password: "password123" }, metadata),
    ).resolves.toMatchObject({ identifier });
  });

  it("rejects more than 254 characters", async () => {
    await expect(
      pipe.transform({ identifier: "a".repeat(255), password: "password123" }, metadata),
    ).rejects.toThrow(BadRequestException);
  });
});
