import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Test } from "@nestjs/testing";
import { getRepositoryToken } from "@nestjs/typeorm";
import { DataSource } from "typeorm";
import { describe, expect, it } from "vitest";
import { EmployeeDomain } from "../employees/entities/employee-domain.entity.js";
import { AuthModule } from "./auth.module.js";
import { AuthController } from "./controllers/auth.controller.js";
import { UserRole } from "./entities/user-role.entity.js";
import { User } from "./entities/user.entity.js";

describe("AuthModule wiring", () => {
  it("resolves every provider and controller it declares", async () => {
    const providers: unknown[] = Reflect.getMetadata("providers", AuthModule);
    const outside = [
      getRepositoryToken(User),
      getRepositoryToken(EmployeeDomain),
      getRepositoryToken(UserRole),
      JwtService,
      DataSource,
    ].map((provide) => ({ provide, useValue: {} }));

    const moduleRef = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        ...(providers as never[]),
        ...outside,
        { provide: ConfigService, useValue: { getOrThrow: () => "unit-test-secret", get: () => undefined } },
      ],
    }).compile();

    for (const provider of providers) expect(moduleRef.get(provider as never)).toBeDefined();
  });
});
