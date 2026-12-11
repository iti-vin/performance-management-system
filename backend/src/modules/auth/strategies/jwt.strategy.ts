import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { InjectRepository } from "@nestjs/typeorm";
import { ExtractJwt, Strategy } from "passport-jwt";
import { Repository } from "typeorm";
import { User } from "../entities/user.entity.js";
import { passwordVersionOf } from "../services/account-keys.js";
import type { JwtPayload } from "../types/jwt-payload.types.js";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  private readonly secret: string;

  constructor(
    config: ConfigService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {
    const secret = config.getOrThrow<string>("JWT_ACCESS_SECRET");
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
    this.secret = secret;
  }

  /** A signed token is not enough: it must belong to the password the account has now. */
  async validate(payload: JwtPayload) {
    const account = await this.users.findOne({ where: { id: payload.sub }, select: { id: true, passwordHash: true } });
    if (!account || payload.pv !== passwordVersionOf(this.secret, account.passwordHash)) {
      throw new UnauthorizedException("Invalid or expired access token");
    }
    return {
      userId: payload.sub,
      email: payload.email ?? null,
      username: payload.username ?? null,
    };
  }
}
