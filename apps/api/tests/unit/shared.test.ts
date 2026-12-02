import { describe, test, expect } from "bun:test";
import { createOrderSchema } from "shared";

const validInput = {
  customerName: "Budi Santoso",
  customerEmail: "budi@example.com",
  customerPhone: "08123456789",
  shippingAddress: "Jl. Surya Sumantri No. 65, Bandung",
  items: [{ productId: 1, qty: 2 }],
};

describe("createOrderSchema", () => {
  test("accepts valid order payload and strips client-supplied price fields", () => {
    const result = createOrderSchema.safeParse({
      ...validInput,
      price: 1,
      subtotal: 1,
      shippingFee: 0,
      total: 1,
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect("price" in result.data).toBe(false);
      expect("subtotal" in result.data).toBe(false);
      expect("shippingFee" in result.data).toBe(false);
      expect("total" in result.data).toBe(false);
    }
  });

  test("rejects invalid email", () => {
    const result = createOrderSchema.safeParse({
      ...validInput,
      customerEmail: "bukan-email",
    });
    expect(result.success).toBe(false);
  });

  test("rejects qty > 99 and accepts qty = 99", () => {
    expect(
      createOrderSchema.safeParse({
        ...validInput,
        items: [{ productId: 1, qty: 99 }],
      }).success
    ).toBe(true);

    expect(
      createOrderSchema.safeParse({
        ...validInput,
        items: [{ productId: 1, qty: 100 }],
      }).success
    ).toBe(false);
  });

  test("rejects shippingAddress shorter than 10 characters", () => {
    const result = createOrderSchema.safeParse({
      ...validInput,
      shippingAddress: "Pendek",
    });
    expect(result.success).toBe(false);
  });
});
