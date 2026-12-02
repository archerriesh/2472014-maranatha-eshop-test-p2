import { describe, test, expect, beforeEach, afterEach } from "bun:test";
import { envFromProcess } from "../../src/env";

const VALID_ENV = {
  ADMIN_PASSWORD: "admin123",
  ADMIN_SESSION_SECRET: "super-secret",
  BANK_NAME: "BCA",
  BANK_ACCOUNT_NUMBER: "1234567890",
  BANK_ACCOUNT_HOLDER: "Maranatha",
  S3_BUCKET: "maranatha",
  S3_PUBLIC_BASE_URL: "http://localhost:9000/maranatha",
  S3_ACCESS_KEY_ID: "minio",
  S3_SECRET_ACCESS_KEY: "minio123",
} as const;

let snapshot: NodeJS.ProcessEnv;

beforeEach(() => {
  snapshot = { ...process.env };
  for (const key of [
    ...Object.keys(VALID_ENV),
    "SHIPPING_FLAT_FEE",
    "S3_REGION",
    "S3_ENDPOINT",
  ]) {
    delete process.env[key];
  }
});

afterEach(() => {
  process.env = snapshot;
});

describe("envFromProcess", () => {
  test("returns valid Env object when all required variables are set", () => {
    Object.assign(process.env, VALID_ENV);
    const env = envFromProcess();

    expect(env).toEqual({
      adminPassword: "admin123",
      adminSessionSecret: "super-secret",
      shippingFlatFee: 0,
      bankName: "BCA",
      bankAccountNumber: "1234567890",
      bankAccountHolder: "Maranatha",
      s3Bucket: "maranatha",
      s3Region: "us-east-1",
      s3Endpoint: undefined,
      s3PublicBaseUrl: "http://localhost:9000/maranatha",
      awsAccessKeyId: "minio",
      awsSecretAccessKey: "minio123",
    });
  });

  test("throws env <KEY> is required when a required variable is missing", () => {
    for (const missingKey of Object.keys(VALID_ENV)) {
      Object.assign(process.env, VALID_ENV);
      delete process.env[missingKey];
      expect(() => envFromProcess()).toThrow(`env ${missingKey} is required`);
    }
  });
});
