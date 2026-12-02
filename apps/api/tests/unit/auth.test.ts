import { describe, test, expect } from "bun:test";
import { adminToken, adminPasswordMatches } from "../../src/lib/auth";

describe("adminToken", () => {
  test("is deterministic for the same secret", () => {
    expect(adminToken("secret-a")).toBe(adminToken("secret-a"));
  });

  test("differs for different secrets", () => {
    expect(adminToken("secret-a")).not.toBe(adminToken("secret-b"));
  });
});

describe("adminPasswordMatches", () => {
  test("returns true when password matches", () => {
    expect(adminPasswordMatches("admin123", "admin123")).toBe(true);
  });

  test("returns false for wrong password of same length", () => {
    expect(adminPasswordMatches("admin124", "admin123")).toBe(false);
  });

  test("returns false safely when password lengths differ", () => {
    expect(adminPasswordMatches("short", "longer-password")).toBe(false);
    expect(adminPasswordMatches("longer-password", "short")).toBe(false);
    expect(adminPasswordMatches("", "admin123")).toBe(false);
  });
});
