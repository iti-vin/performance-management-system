import { UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Repository } from "typeorm";
import { describe, expect, it, vi } from "vitest";
import type { User } from "../entities/user.entity.js";
import { passwordVersionOf } from "../services/account-keys.js";
import { JwtStrategy } from "./jwt.strategy.js";

const SECRET = "unit-test-secret";
const config = { getOrThrow: () => SECRET } as unknown as ConfigService;

function strategyFor(account: Partial<User> | null) {
  const users = { findOne: vi.fn().mockResolvedValue(account) };
  return { users, strategy: new JwtStrategy(config, users as unknown as Repository<User>) };
}

const account = { id: "30", passwordHash: "current-hash" };
const claims = { sub: "30", type: "access", username: "janedoe", pv: passwordVersionOf(SECRET, "current-hash") };

describe("JwtStrategy", () => {
  it("accepts a token of the current password, reading only what it needs", async () => {
    const { strategy, users } = strategyFor(account);

    await expect(strategy.validate(claims)).resolves.toEqual({ userId: "30", email: null, username: "janedoe" });
    expect(users.findOne).toHaveBeenCalledWith({ where: { id: "30" }, select: { id: true, passwordHash: true } });
  });

  it.each([
    ["was signed before the password changed", { ...claims, pv: passwordVersionOf(SECRET, "old-hash") }],
    ["carries no password version", { sub: "30", type: "access" }],
  ])("refuses a token that %s", async (_reason, payload) => {
    await expect(strategyFor(account).strategy.validate(payload)).rejects.toThrow(UnauthorizedException);
  });

  it("refuses a token whose account is gone", async () => {
    await expect(strategyFor(null).strategy.validate(claims)).rejects.toThrow(UnauthorizedException);
  });
});
