import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import * as bcrypt from "bcryptjs";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { REMEMBERED_SESSION_SECONDS, roleCodeSchema, type CurrentUserDto } from "@pms/shared-types";

// Entities
import { User } from "../entities/user.entity.js";
import { EmployeeDomain } from "../../employees/entities/employee-domain.entity.js";
import { UserRole } from "../entities/user-role.entity.js";
import { LoginLockedException, nextLoginState, UnknownNameLocks } from "./login-lock.js";
import { passwordVersionOf } from "./account-keys.js";
import type { JwtPayload } from "../types/jwt-payload.types.js";

// Public dummy hash keeps unknown-account failures on the same bcrypt path.
const DUMMY_PASSWORD_HASH = "$2b$10$QrE0aGNOnK5bTuVY3sg9xugTU.8fDihC6pXK/mgW.EiwaN56VmHnW";

@Injectable()
export class AuthService {
  private readonly unknownNames = new UnknownNameLocks();

  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(EmployeeDomain)
    private readonly employees: Repository<EmployeeDomain>,
    @InjectRepository(UserRole)
    private readonly userRoles: Repository<UserRole>,

    private readonly jwt: JwtService,

    private readonly dataSource: DataSource,

    private readonly config: ConfigService,
  ) {}

  async login(identifier: string, password: string, rememberMe = false) {
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier);

    const { user, lockedUntil } = await this.dataSource.transaction(async (manager) => {
      const users = manager.getRepository(User);
      const account = await users.findOne({
        where: isEmail ? { email: identifier } : { username: identifier },
        lock: { mode: "pessimistic_write" },
      });
      const now = Date.now();
      const isLocked = (account?.loginLockedUntil?.getTime() ?? 0) > now;
      const passwordHash = account && !isLocked ? account.passwordHash : DUMMY_PASSWORD_HASH;
      const matches = await bcrypt.compare(password, passwordHash);
      if (!account) return { user: null, lockedUntil: this.unknownNames.fail(identifier, Date.now()) };
      if (isLocked) return { user: null, lockedUntil: account.loginLockedUntil };

      const next = nextLoginState(account, matches, Date.now());
      if (next.failedLoginAttempts !== account.failedLoginAttempts || account.loginLockedUntil) {
        await users.update(account.id, next);
      }
      return { user: matches ? account : null, lockedUntil: next.loginLockedUntil };
    });
    // Thrown after the transaction, so the stored count and lock stay.
    if (lockedUntil) {
      throw new LoginLockedException(Math.ceil((lockedUntil.getTime() - Date.now()) / 1000));
    }
    if (!user) {
      throw new UnauthorizedException("Invalid credentials");
    }

    return this.issueTokens(user, rememberMe);
  }

  /**
   * The account behind a token. The role is the account role, the one
   * AdminRoleGuard checks, so the menu a user sees matches what the API lets
   * that user do. pms.employees has no role column.
   */
  async getCurrentUser(userId: string): Promise<CurrentUserDto> {
    const user = await this.users.findOne({ where: { id: userId } });
    if (!user) throw new UnauthorizedException("User not found");

    const employee = await this.employees.findOne({ where: { id: user.employeeId } });
    const role = await this.userRoles.findOne({ where: { id: user.userRoleId } });
    const code = roleCodeSchema.safeParse(role?.code);
    if (!code.success) throw new ForbiddenException("This account has no recognized role");

    return {
      userId: user.id,
      email: user.email || null,
      username: user.username || null,
      role: code.data,
      employeeCode: employee?.employeeCode ?? null,
      firstName: employee?.firstName ?? null,
      lastName: employee?.lastName ?? null,
      company: employee?.company ?? null,
    };
  }

  async refreshToken(token: string) {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verify(token);
    } catch {
      throw new UnauthorizedException("Invalid or expired access token");
    }
    if (payload.type !== "access") {
      throw new UnauthorizedException("Invalid token type");
    }
    // A remembered session ends seven days after its login. Renewing it would extend it without end.
    if (payload.rem) {
      throw new UnauthorizedException("A remembered session is not renewed");
    }
    const user = await this.users.findOne({ where: { id: payload.sub } });
    if (!user) {
      throw new UnauthorizedException("User not found");
    }
    if (payload.pv !== this.versionOf(user)) {
      throw new UnauthorizedException("Invalid or expired access token");
    }
    return {
      accessToken: await this.signAccess(user, { expiresIn: 7200 }),
      expiresIn: 2 * 60 * 60,
    };
  }

  private async issueTokens(user: User, rememberMe: boolean) {
    const expiresIn = rememberMe ? REMEMBERED_SESSION_SECONDS : 3600;
    const accessToken = await this.signAccess(user, { expiresIn, rememberMe });
    return { accessToken, expiresIn };
  }

  private versionOf(user: User) {
    return passwordVersionOf(this.config.getOrThrow<string>("JWT_ACCESS_SECRET"), user.passwordHash);
  }

  private async signAccess(user: User, { expiresIn, rememberMe }: { expiresIn: number; rememberMe?: boolean }) {
    const payload: JwtPayload = { sub: user.id, type: "access", pv: this.versionOf(user) };
    if (user.email) payload.email = user.email;
    if (user.username) payload.username = user.username;
    if (rememberMe) payload.rem = true;
    return this.jwt.sign(payload, { expiresIn });
  }

}
