import { ApiProperty } from "@nestjs/swagger";
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from "@pms/shared-types";
import { Transform } from "class-transformer";
import { IsEmail, IsNotEmpty, IsString, MaxLength, MinLength } from "class-validator";
import { Match } from "../../../common/decorators/matches.decorator.js";

const trimmed = ({ value }: { value: unknown }) => (typeof value === "string" ? value.trim() : value);

export class PasswordResetRequestDto {
  @ApiProperty({ example: "jane@example.com" })
  @IsString()
  @Transform(trimmed)
  @IsEmail()
  @MaxLength(254)
  email: string;
}

export class ResetPasswordDto {
  @ApiProperty({ description: "The token of the link in the reset mail" })
  @IsString()
  @Transform(trimmed)
  @IsNotEmpty()
  @MaxLength(4096)
  token: string;

  @ApiProperty()
  @IsString()
  @MinLength(MIN_PASSWORD_LENGTH)
  @MaxLength(MAX_PASSWORD_LENGTH)
  password: string;

  @ApiProperty()
  @IsString()
  @Match("password")
  confirmPassword: string;
}
