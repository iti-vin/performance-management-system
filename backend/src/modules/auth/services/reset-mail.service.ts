import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createTransport } from "nodemailer";
import type { Env } from "../../../config/env.config.js";

const LOCAL_HOSTS = ["localhost", "127.0.0.1", "[::1]"];

/**
 * The mail with the password reset link. With no mail server, a local site prints the link
 * for development. A link is a secret: nothing else ever logs it, or the address.
 */
@Injectable()
export class ResetMailService {
  private readonly logger = new Logger(ResetMailService.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  /** It never throws: the reset request answers the same whatever happens here. */
  async send(to: string, token: string): Promise<void> {
    try {
      const site = this.setting("APP_BASE_URL");
      if (!site) return this.logger.warn("Password reset mail not sent: APP_BASE_URL is not set.");

      // The site address is the configured one, never the host of a request.
      const { hostname } = new URL(site);
      const link = `${site.replace(/\/+$/, "")}/reset-password#token=${token}`;
      const host = this.setting("SMTP_HOST");
      if (host) return await this.deliver({ host, to, link });
      if (LOCAL_HOSTS.includes(hostname)) return this.logger.log(`Password reset link (no mail server): ${link}`);
      this.logger.warn("Password reset mail not sent: SMTP_HOST is not set.");
    } catch (error) {
      // The message of a mail error can hold the address: log its code only.
      const { code, name } = error as { code?: string; name?: string };
      this.logger.error(`Password reset mail failed: ${code ?? name ?? "unknown"}`);
    }
  }

  private async deliver({ host, to, link }: { host: string; to: string; link: string }) {
    const port = Number(this.setting("SMTP_PORT")) || 587;
    const user = this.setting("SMTP_USER");
    const transport = createTransport({
      host,
      port,
      secure: port === 465,
      // A remote server must encrypt: the mail holds the link. A server on this computer may not offer TLS.
      requireTLS: port !== 465 && !LOCAL_HOSTS.includes(host),
      ...(user && { auth: { user, pass: this.setting("SMTP_PASSWORD") } }),
    });
    await transport.sendMail({
      from: this.setting("SMTP_FROM") || user,
      to,
      subject: "Reset your HRDotNet Performance password",
      text: `Set a new password with this link. It works one time and expires in 15 minutes.\n\n${link}\n\nIf you did not ask for this, ignore this mail. Your password does not change.`,
      html: `<p>Set a new password with this link. It works one time and expires in 15 minutes.</p><p><a href="${link}">Reset password</a></p><p>If you did not ask for this, ignore this mail. Your password does not change.</p>`,
    });
  }

  private setting(name: "APP_BASE_URL" | "SMTP_HOST" | "SMTP_PORT" | "SMTP_USER" | "SMTP_PASSWORD" | "SMTP_FROM") {
    return (this.config.get(name, { infer: true }) as string | undefined)?.trim() ?? "";
  }
}
