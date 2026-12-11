import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { PassportModule } from "@nestjs/passport";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AuthController } from "./controllers/auth.controller.js";
import { AuthService } from "./services/auth.service.js";
import { AccountRegistrationService } from "./services/account-registration.service.js";
import { JwtStrategy } from "./strategies/jwt.strategy.js";
import { PasswordResetService } from "./services/password-reset.service.js";
import { ResetMailService } from "./services/reset-mail.service.js";
import { User } from "./entities/user.entity.js";
import { UserRole } from "./entities/user-role.entity.js";
import { EmployeeDomain } from "../employees/entities/employee-domain.entity.js";

@Module({
  imports: [
    TypeOrmModule.forFeature([User, EmployeeDomain, UserRole]),
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>("JWT_ACCESS_SECRET"),
        signOptions: { expiresIn: "1h" },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, AccountRegistrationService, JwtStrategy, PasswordResetService, ResetMailService],
  exports: [AuthService],
})
export class AuthModule {}
