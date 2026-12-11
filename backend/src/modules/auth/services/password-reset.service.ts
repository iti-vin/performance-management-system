import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import * as bcrypt from "bcryptjs";
import { DataSource, Repository, type EntityManager } from "typeorm";
import { writeAudit } from "../../../common/audit/write-audit.js";
import { EmployeeDomain } from "../../employees/entities/employee-domain.entity.js";
import { NO_SIGN_IN, sameText } from "../../employees/services/employee.service.js";
import { User } from "../entities/user.entity.js";
import { resetKeyOf } from "./account-keys.js";
import { ResetMailService } from "./reset-mail.service.js";

const PURPOSE = "password_reset";
const INVALID_LINK = "This reset link is invalid or has expired";

/**
 * Forgot password. The link is a token signed with a key that follows the current password
 * hash, so it needs no table and stops working once the password changes.
 */
@Injectable()
export class PasswordResetService {
  private readonly logger = new Logger(PasswordResetService.name);

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly dataSource: DataSource,
    private readonly mail: ResetMailService,
  ) {}

  /** Mails a link when the address is of one account that can sign in. It tells the caller nothing. */
  async request(email: string): Promise<void> {
    const found = await this.users.find({ where: { email: sameText("email", email) }, take: 2 });
    if (found.length > 1) {
      return this.logger.warn("Password reset skipped: two accounts share an address in different letter case.");
    }
    const [account] = found;
    if (!account || account.passwordHash === NO_SIGN_IN) return;
    const token = this.jwt.sign({ sub: account.id, type: PURPOSE }, { secret: this.keyOf(account), expiresIn: "15m" });
    // Not awaited: the time of the answer must not tell whether an account exists.
    void this.mail.send(account.email, token);
  }

  async reset(token: string, password: string): Promise<void> {
    const id = this.accountIdOf(token);
    await this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      // Locked, so one link cannot be used by two requests at the same time.
      const account = await users.findOne({ where: { id }, lock: { mode: "pessimistic_write" } });
      if (!account || account.passwordHash === NO_SIGN_IN) throw new BadRequestException(INVALID_LINK);
      this.check(token, account);
      await users.update(account.id, {
        passwordHash: await bcrypt.hash(password, 10),
        failedLoginAttempts: 0,
        loginLockedUntil: null,
      });
      await this.audit(manager, account.employeeId);
    });
  }

  /** The account a token names. Not yet trusted: it only says whose key to check it with. */
  private accountIdOf(token: string): string {
    const sub = this.jwt.decode<{ sub?: unknown } | null>(token)?.sub;
    if (typeof sub !== "string" || !/^\d{1,18}$/.test(sub)) throw new BadRequestException(INVALID_LINK);
    return sub;
  }

  private check(token: string, account: User): void {
    let claims: { type?: string; exp?: number };
    try {
      claims = this.jwt.verify(token, { secret: this.keyOf(account), algorithms: ["HS256"] });
    } catch (error) {
      throw new BadRequestException(INVALID_LINK, { cause: error });
    }
    if (claims.type !== PURPOSE || !claims.exp) throw new BadRequestException(INVALID_LINK);
  }

  private keyOf(account: User): string {
    return resetKeyOf(this.config.getOrThrow<string>("JWT_ACCESS_SECRET"), account.passwordHash, account.email);
  }

  /** The audit columns are uuids, so the row names the employee. It holds no hash. */
  private async audit(manager: EntityManager, employeeId: string): Promise<void> {
    const employee = await manager
      .getRepository(EmployeeDomain)
      .findOne({ where: { id: employeeId }, select: { id: true, guid: true } });
    if (!employee?.guid) return this.logger.warn("Password reset not audited: the employee has no guid.");
    await writeAudit(manager, {
      entityType: "user_account",
      entityId: employee.guid,
      action: "password_reset",
      actorId: employee.guid,
      beforeJson: null,
      afterJson: null,
    });
  }
}
