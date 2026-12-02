import { describe, test, expect } from "bun:test";
import { Hono } from "hono";
import {
  MEMBER_COOKIE,
  memberToken,
  memberIdFromCookie,
} from "../../src/lib/member-session";
import type { Env } from "../../src/env";

const env: Env = {
  adminPassword: "admin",
  adminSessionSecret: "member-secret-key",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "test",
  awsSecretAccessKey: "test",
};

function makeApp() {
  const app = new Hono();
  app.get("/check", (c) => c.json({ id: memberIdFromCookie(c, env) }));
  return app;
}

describe("memberToken", () => {
  test("is consistent for the same secret and id", () => {
    expect(memberToken("sec", 42)).toBe(memberToken("sec", 42));
  });

  test("differs for different ids or secrets", () => {
    expect(memberToken("sec", 1)).not.toBe(memberToken("sec", 2));
    expect(memberToken("sec-a", 1)).not.toBe(memberToken("sec-b", 1));
  });
});

describe("memberIdFromCookie", () => {
  test("returns member id for valid cookie", async () => {
    const app = makeApp();
    const token = memberToken(env.adminSessionSecret, 7);
    const res = await app.request("/check", {
      headers: { cookie: `${MEMBER_COOKIE}=${token}` },
    });
    expect(await res.json()).toEqual({ id: 7 });
  });

  test("returns null when cookie is missing or invalid", async () => {
    const app = makeApp();

    const noCookie = await app.request("/check");
    expect(await noCookie.json()).toEqual({ id: null });

    const wrongToken = await app.request("/check", {
      headers: { cookie: `${MEMBER_COOKIE}=invalid-token` },
    });
    expect(await wrongToken.json()).toEqual({ id: null });

    const wrongSecret = await app.request("/check", {
      headers: { cookie: `${MEMBER_COOKIE}=${memberToken("other-secret", 7)}` },
    });
    expect(await wrongSecret.json()).toEqual({ id: null });
  });
});
