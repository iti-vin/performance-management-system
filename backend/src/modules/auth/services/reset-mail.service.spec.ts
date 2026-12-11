import { Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createTransport } from "nodemailer";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Env } from "../../../config/env.config.js";
import { ResetMailService } from "./reset-mail.service.js";

vi.mock("nodemailer", () => ({ createTransport: vi.fn() }));

const TO = "jane@example.com";
const TOKEN = "header.claims.signature";
const SMTP = {
  APP_BASE_URL: "https://pms.example.com/",
  SMTP_HOST: "smtp.example.com",
  SMTP_PORT: "587",
  SMTP_USER: "mailer",
  SMTP_PASSWORD: "test-only-smtp-key",
  SMTP_FROM: '"PMS" <no-reply@example.com>',
};

const serviceWith = (env: Record<string, string>) =>
  new ResetMailService({ get: (name: string) => env[name] } as unknown as ConfigService<Env, true>);

describe("ResetMailService", () => {
  const sendMail = vi.fn();
  let logged: string[];

  beforeEach(() => {
    logged = [];
    const keep = (...parts: unknown[]) => void logged.push(JSON.stringify(parts));
    vi.spyOn(Logger.prototype, "log").mockImplementation(keep);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(keep);
    vi.spyOn(Logger.prototype, "error").mockImplementation(keep);
    sendMail.mockReset().mockResolvedValue({});
    vi.mocked(createTransport).mockReset().mockReturnValue({ sendMail } as never);
  });

  afterEach(() => vi.restoreAllMocks());

  it("mails a link to the site, with the token after the # so no server log holds it", async () => {
    await serviceWith(SMTP).send(TO, TOKEN);

    expect(createTransport).toHaveBeenCalledWith({
      host: "smtp.example.com",
      port: 587,
      secure: false,
      requireTLS: true,
      auth: { user: "mailer", pass: "test-only-smtp-key" },
    });
    const link = `https://pms.example.com/reset-password#token=${TOKEN}`;
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: SMTP.SMTP_FROM,
        to: TO,
        subject: "Reset your HRDotNet Performance password",
        text: expect.stringContaining(link),
        html: expect.stringContaining(`<a href="${link}">Reset password</a>`),
      }),
    );
    expect(logged).toEqual([]);
  });

  it("uses TLS from the start on port 465", async () => {
    await serviceWith({ ...SMTP, SMTP_PORT: "465" }).send(TO, TOKEN);

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ port: 465, secure: true, requireTLS: false }));
  });

  it.each([
    ["any other port of a remote server", { SMTP_PORT: "2525" }, true],
    ["a mail server on this computer", { SMTP_HOST: "localhost", SMTP_PORT: "1025" }, false],
  ])("requires TLS for %s only when it should", async (_case, change, requireTLS) => {
    await serviceWith({ ...SMTP, ...change }).send(TO, TOKEN);

    expect(createTransport).toHaveBeenCalledWith(expect.objectContaining({ requireTLS }));
  });

  it("prints the link for local work when no mail server is set", async () => {
    await serviceWith({ APP_BASE_URL: "http://localhost:3000" }).send(TO, TOKEN);

    expect(createTransport).not.toHaveBeenCalled();
    expect(logged.join()).toContain(`http://localhost:3000/reset-password#token=${TOKEN}`);
  });

  it.each([
    ["a public site has no mail server", { APP_BASE_URL: "https://pms.example.com" }],
    ["the site address is not set", { SMTP_HOST: "smtp.example.com" }],
    ["the site address is not an address", { APP_BASE_URL: "pms" }],
  ])("sends nothing and never logs the link when %s", async (_reason, env) => {
    await expect(serviceWith(env).send(TO, TOKEN)).resolves.toBeUndefined();

    expect(sendMail).not.toHaveBeenCalled();
    expect(logged).toHaveLength(1);
    expect(logged.join()).not.toContain(TOKEN);
  });

  it("keeps a failed send to itself, and logs neither the link nor the address", async () => {
    sendMail.mockRejectedValue(Object.assign(new Error(`550 ${TO} refused`), { code: "EENVELOPE" }));

    await expect(serviceWith(SMTP).send(TO, TOKEN)).resolves.toBeUndefined();

    expect(logged.join()).toContain("EENVELOPE");
    expect(logged.join()).not.toContain(TOKEN);
    expect(logged.join()).not.toContain(TO);
  });
});
