import { describe, test, expect } from "bun:test";
import { createS3Presigner } from "../../src/lib/s3";
import type { Env } from "../../src/env";

const env: Env = {
  adminPassword: "admin",
  adminSessionSecret: "secret",
  shippingFlatFee: 15000,
  bankName: "BCA",
  bankAccountNumber: "1234567890",
  bankAccountHolder: "PT Test",
  s3Bucket: "maranatha",
  s3Region: "us-east-1",
  s3Endpoint: "http://localhost:9000",
  s3PublicBaseUrl: "http://localhost:9000/maranatha",
  awsAccessKeyId: "minioadmin",
  awsSecretAccessKey: "minioadmin",
};

describe("createS3Presigner", () => {
  test("rejects non-image content types with INVALID_CONTENT_TYPE", async () => {
    const presigner = createS3Presigner(env);
    await expect(
      presigner.createPresignedUpload({
        filename: "doc.pdf",
        contentType: "application/pdf",
      })
    ).rejects.toThrow("INVALID_CONTENT_TYPE");

    await expect(
      presigner.createPresignedUpload({
        filename: "anim.gif",
        contentType: "image/gif",
      })
    ).rejects.toThrow("INVALID_CONTENT_TYPE");
  });

  test("generates key products/<uuid>-<filename> and publicUrl for allowed images", async () => {
    const presigner = createS3Presigner(env);
    const result = await presigner.createPresignedUpload({
      filename: "kaos.jpg",
      contentType: "image/jpeg",
    });

    const uuidPrefix = /^products\/[0-9a-f-]{36}-kaos\.jpg$/;
    expect(result.fields.key).toMatch(uuidPrefix);
    expect(result.publicUrl).toBe(`${env.s3PublicBaseUrl}/${result.fields.key}`);
    expect(result.uploadUrl).toContain("http://localhost:9000/maranatha");
  });
});
