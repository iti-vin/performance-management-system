import { Body, Controller, Get, HttpCode, HttpStatus, Logger, Post, Req, UnauthorizedException, UseGuards } from "@nestjs/common";
import {
  ApiAcceptedResponse,
  ApiBadRequestResponse,
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from "@nestjs/swagger";
import type { Request } from "express";
import { AuthService } from "../services/auth.service.js";
import { PasswordResetService } from "../services/password-reset.service.js";
import { PasswordResetRequestDto, ResetPasswordDto } from "../dtos/password-reset.dto.js";
import { LoginLockedException } from "../services/login-lock.js";
import { LoginDto } from "../dtos/login.dto.js";
import { RefreshTokenDto } from "../dtos/refresh-token.dto.js";
import { JwtAuthGuard } from "../../../common/guards/jwt-auth.guard.js";
import { RateLimit } from "../../../common/rate-limit/rate-limit.decorator.js";
import { CurrentUserResponseDto } from "../dtos/current-user-response.dto.js";
import { TokenResponseDto } from "../dtos/token-response.dto.js";
import { ApiErrorResponseDto } from "../../../common/dtos/api-response.dto.js";

@ApiTags("Authentication")
@Controller("auth")
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly auth: AuthService,
    private readonly passwordReset: PasswordResetService,
  ) {}

  @Post("login")
  @RateLimit("login")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "authenticate with email or username and password" })
  @ApiOkResponse({ description: "Success", type: TokenResponseDto })
  @ApiBadRequestResponse({ description: "Bad Request", type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ description: "Unauthorized", type: ApiErrorResponseDto })
  @ApiTooManyRequestsResponse({
    description: "Locked or limited login. The Retry-After header holds the seconds.",
    type: ApiErrorResponseDto,
  })
  async login(@Body() dto: LoginDto, @Req() request: Request) {
    try {
      return await this.auth.login(dto.identifier, dto.password, dto.rememberMe === true);
    } catch (error) {
      if (error instanceof LoginLockedException) {
        request.res?.setHeader("Retry-After", String(error.retryAfterSeconds));
        this.logger.warn({ event: "login_locked", peerIp: request.socket.remoteAddress });
      }
      if (error instanceof UnauthorizedException) {
        this.logger.warn({ event: "login_rejected", peerIp: request.socket.remoteAddress });
      }
      throw error;
    }
  }

  @Post("password-reset-requests")
  @RateLimit("password-reset-request")
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: "mail a password reset link, if the address has an account" })
  @ApiAcceptedResponse({ description: "The same answer for every address" })
  @ApiBadRequestResponse({ description: "Bad Request", type: ApiErrorResponseDto })
  @ApiTooManyRequestsResponse({ description: "Too many requests", type: ApiErrorResponseDto })
  async requestPasswordReset(@Body() dto: PasswordResetRequestDto) {
    await this.passwordReset.request(dto.email);
    return { message: "If that email has an account, a reset link is on its way." };
  }

  @Post("password-resets")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "set a new password with the token of a reset link" })
  @ApiOkResponse({ description: "Success" })
  @ApiBadRequestResponse({ description: "A bad body, or a link that is invalid or expired", type: ApiErrorResponseDto })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() request: Request) {
    await this.passwordReset.reset(dto.token, dto.password);
    this.logger.log({ event: "password_reset", peerIp: request.socket.remoteAddress });
    return { message: "Password updated." };
  }

  @Post("refresh-token")
  @RateLimit("refresh")
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "submit a valid access token to get a new one with longer expiry" })
  @ApiOkResponse({ description: "Success", type: TokenResponseDto })
  @ApiBadRequestResponse({ description: "Bad Request", type: ApiErrorResponseDto })
  @ApiUnauthorizedResponse({ description: "Unauthorized", type: ApiErrorResponseDto })
  async refreshToken(@Body() dto: RefreshTokenDto) {
    return this.auth.refreshToken(dto.accessToken);
  }

  @Get("me")
  @RateLimit("session")
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: "Get the current authenticated user" })
  @ApiOkResponse({ description: "Success", type: CurrentUserResponseDto })
  @ApiUnauthorizedResponse({ description: "Unauthorized", type: ApiErrorResponseDto })
  async me(@Req() req: Request) {
    const { userId } = (req as unknown as { user: { userId: string } }).user;
    return this.auth.getCurrentUser(userId);
  }
}
