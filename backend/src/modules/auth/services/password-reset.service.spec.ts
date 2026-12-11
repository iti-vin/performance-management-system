import { BadRequestException, Logger } from "@nestjs/common";
import type { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import type { DataSource, FindOperator, Repository } from "typeorm";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuditEvent } from "../../../common/entities/audit-event.entity.js";
import { EmployeeDomain } from "../../employees/entities/employee-domain.entity.js";
import { User } from "../entities/user.entity.js";
import { resetKeyOf } from "./account-keys.js";
import { PasswordResetService } from "./password-reset.service.js";
import type { ResetMailService } from "./reset-mail.service.js";

const SECRET = "unit-test-secret";
const GUID = "6f9619ff-8b86-4d11-b42d-00c04fc964ff";

describe("PasswordResetService", () => {
  const jwt = new JwtService({ secret: SECRET });
  let account: User;
  const users = { find: vi.fn(), findOne: vi.fn(), update: vi.fn() };
  const employees = { findOne: vi.fn() };
  const manager = {
    getRepository: (entity: unknown) => (entity === EmployeeDomain ? employees : users),
    create: vi.fn((_entity: unknown, data: Record<string, unknown>) => data),
    save: vi.fn(),
  };
  const dataSource = { transaction: vi.fn((run: (transaction: typeof manager) => Promise<unknown>) => run(manager)) };
  const mail = { send: vi.fn() };
  let service: PasswordResetService;

  beforeEach(async () => {
    account = {
      id: "30",
      employeeId: "20",
      email: "Jane@Example.com",
      passwordHash: await bcrypt.hash("old-password", 4),
    } as User;
    users.find.mockReset().mockResolvedValue([account]);
    users.findOne.mockReset().mockImplementation(async () => account);
    users.update.mockReset().mockImplementation(async (_id: string, change: Partial<User>) => {
      account = { ...account, ...change };
    });
    employees.findOne.mockReset().mockResolvedValue({ id: "20", guid: GUID });
    manager.create.mockClear();
    manager.save.mockReset();
    mail.send.mockReset().mockResolvedValue(undefined);
    vi.spyOn(Logger.prototype, "warn").mockImplementation(() => undefined);
    service = new PasswordResetService(
      users as unknown as Repository<User>,
      jwt,
      { getOrThrow: () => SECRET } as unknown as ConfigService,
      dataSource as unknown as DataSource,
      mail as unknown as ResetMailService,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  /** The token of the link that one request mails. */
  const mailedToken = async () => {
    await service.request("jane@example.com");
    return mail.send.mock.calls.at(-1)?.[1] as string;
  };

  describe("request", () => {
    it("finds the account whatever the letter case, and mails its own address a 15 minute link", async () => {
      const token = await mailedToken();

      const [options] = users.find.mock.calls[0] as [{ where: { email: FindOperator<string> }; take: number }];
      const { where, take } = options;
      expect(where.email.getSql?.("email")).toBe("LOWER(TRIM(email)) = LOWER(TRIM(:email))");
      expect(where.email.objectLiteralParameters).toEqual({ email: "jane@example.com" });
      expect(take).toBe(2);
      expect(mail.send).toHaveBeenCalledWith("Jane@Example.com", token);
      const claims = jwt.decode<{ sub: string; type: string; iat: number; exp: number }>(token);
      expect(claims).toMatchObject({ sub: "30", type: "password_reset" });
      expect(claims.exp - claims.iat).toBe(900);
    });

    it.each([
      ["no account has the address", []],
      ["the row only keeps a user type, and has never signed in", [{ id: "31", passwordHash: "!" }]],
      ["two accounts differ only by letter case", [{ id: "1", passwordHash: "a" }, { id: "2", passwordHash: "b" }]],
    ])("mails nothing, and says nothing, when %s", async (_reason, found) => {
      users.find.mockResolvedValue(found);

      await expect(service.request("jane@example.com")).resolves.toBeUndefined();
      expect(mail.send).not.toHaveBeenCalled();
    });

    it("does not wait for the mail server", async () => {
      mail.send.mockReturnValue(new Promise(() => undefined));

      await expect(service.request("jane@example.com")).resolves.toBeUndefined();
    });
  });

  describe("reset", () => {
    it("stores the new password, ends a login lock, and writes an audit row with no hash", async () => {
      const token = await mailedToken();

      await service.reset(token, "new-password");

      expect(users.findOne).toHaveBeenCalledWith({ where: { id: "30" }, lock: { mode: "pessimistic_write" } });
      expect(users.update).toHaveBeenCalledWith("30", expect.objectContaining({ failedLoginAttempts: 0, loginLockedUntil: null }));
      await expect(bcrypt.compare("new-password", account.passwordHash)).resolves.toBe(true);
      expect(manager.create).toHaveBeenCalledWith(
        AuditEvent,
        expect.objectContaining({
          entityType: "user_account",
          entityId: GUID,
          actorId: GUID,
          action: "password_reset",
          beforeJson: null,
          afterJson: null,
        }),
      );
      expect(manager.save).toHaveBeenCalled();
    });

    it("works one time", async () => {
      const token = await mailedToken();
      await service.reset(token, "new-password");
      users.update.mockClear();

      await expect(service.reset(token, "other-password")).rejects.toThrow(BadRequestException);
      expect(users.update).not.toHaveBeenCalled();
    });

    it("stops working when the login email changes, so the old mailbox cannot use it", async () => {
      const token = await mailedToken();
      account = { ...account, email: "jane.new@example.com" };

      await expect(service.reset(token, "new-password")).rejects.toThrow(BadRequestException);
      expect(users.update).not.toHaveBeenCalled();
    });

    it("expires after 15 minutes", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(0);
      const token = await mailedToken();
      vi.setSystemTime(901_000);

      await expect(service.reset(token, "new-password")).rejects.toThrow(BadRequestException);
      expect(users.update).not.toHaveBeenCalled();
    });

    it.each([
      ["is not a token", () => "not-a-token"],
      ["names no account number", () => jwt.sign({ sub: "30 OR 1=1", type: "password_reset" })],
      ["is an access token", () => jwt.sign({ sub: "30", type: "access" }, { expiresIn: 600 })],
      ["has the right claims under another key", () => jwt.sign({ sub: "30", type: "password_reset" }, { secret: "guess", expiresIn: 600 })],
      ["has no end", () => jwt.sign({ sub: "30", type: "password_reset" }, { secret: resetKeyOf(SECRET, account.passwordHash, account.email) })],
      ["has another purpose", () => jwt.sign({ sub: "30", type: "access" }, { secret: resetKeyOf(SECRET, account.passwordHash, account.email), expiresIn: 600 })],
    ])("refuses a link whose token %s", async (_reason, token) => {
      await expect(service.reset(token(), "new-password")).rejects.toThrow("This reset link is invalid or has expired");
      expect(users.update).not.toHaveBeenCalled();
    });

    it("refuses a link whose account is gone", async () => {
      const token = await mailedToken();
      users.findOne.mockResolvedValue(null);

      await expect(service.reset(token, "new-password")).rejects.toThrow(BadRequestException);
    });
  });
});
