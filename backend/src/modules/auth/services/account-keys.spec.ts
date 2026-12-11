import { describe, expect, it } from "vitest";
import { passwordVersionOf, resetKeyOf } from "./account-keys.js";

const SECRET = "unit-test-secret";

describe("keys that follow the password hash", () => {
  it("changes the session version and the reset key when the password hash changes", () => {
    expect(passwordVersionOf(SECRET, "hash-one")).not.toBe(passwordVersionOf(SECRET, "hash-two"));
    expect(resetKeyOf(SECRET, "hash-one", "a@x.co")).not.toBe(resetKeyOf(SECRET, "hash-two", "a@x.co"));
    expect(passwordVersionOf(SECRET, "hash-one")).toBe(passwordVersionOf(SECRET, "hash-one"));
  });

  it("never shows the hash, and never a part of the reset key", () => {
    const version = passwordVersionOf(SECRET, "hash-one");

    expect(version).toHaveLength(22);
    expect(version).not.toContain("hash-one");
    // Anyone with a session token can read the version: it must not be a piece of the signing key.
    expect(resetKeyOf(SECRET, "hash-one", "a@x.co")).not.toContain(version);
  });

  it("ties a reset key to the address the link was mailed to, without joining two values into one", () => {
    expect(resetKeyOf(SECRET, "hash-one", "a@x.co")).not.toBe(resetKeyOf(SECRET, "hash-one", "b@x.co"));
    expect(resetKeyOf(SECRET, "ab", "c")).not.toBe(resetKeyOf(SECRET, "a", "bc"));
  });

  it("depends on the server secret", () => {
    expect(passwordVersionOf("another-secret", "hash-one")).not.toBe(passwordVersionOf(SECRET, "hash-one"));
  });
});
