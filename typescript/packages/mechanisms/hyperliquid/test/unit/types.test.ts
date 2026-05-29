import { describe, it, expect } from "vitest";
import {
  ExactHyperliquidPayloadSchema,
  HyperliquidTokenIdRegex,
  HyperliquidErrorReasons,
  type ExactHyperliquidPayload,
} from "../../src/types";

describe("Hyperliquid Types", () => {
  describe("HyperliquidTokenIdRegex", () => {
    it("should match valid token IDs", () => {
      expect(HyperliquidTokenIdRegex.test("USDC:0xeb62eee3685fc4c43992febcd9e75443")).toBe(true);
      expect(HyperliquidTokenIdRegex.test("ETH:0x1234567890abcdef1234567890abcdef12345678")).toBe(true);
    });

    it("should reject invalid token IDs", () => {
      expect(HyperliquidTokenIdRegex.test("USDC")).toBe(false);
      expect(HyperliquidTokenIdRegex.test("0xeb62eee3685fc4c43992febcd9e75443")).toBe(false);
      expect(HyperliquidTokenIdRegex.test("USDC:notahex")).toBe(false);
    });
  });

  describe("ExactHyperliquidPayloadSchema", () => {
    it("should accept valid payload with hex signature", () => {
      const payload = {
        action: { type: "spotSend", destination: "0x1234" },
        signature: "0xabcdef1234567890",
        nonce: 1234567890,
        user: "0x1234567890123456789012345678901234567890",
      };

      const result = ExactHyperliquidPayloadSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it("should accept valid payload with structured signature", () => {
      const payload = {
        action: { type: "spotSend", destination: "0x1234" },
        signature: {
          r: "0x1234567890abcdef",
          s: "0xfedcba0987654321",
          v: 27,
        },
        nonce: 1234567890,
        user: "0x1234567890123456789012345678901234567890",
      };

      const result = ExactHyperliquidPayloadSchema.safeParse(payload);
      expect(result.success).toBe(true);
    });

    it("should reject payload with invalid user address", () => {
      const payload = {
        action: { type: "spotSend" },
        signature: "0xabcdef",
        nonce: 123,
        user: "invalid-address",
      };

      const result = ExactHyperliquidPayloadSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });

    it("should reject payload with non-positive nonce", () => {
      const payload = {
        action: { type: "spotSend" },
        signature: "0xabcdef",
        nonce: 0,
        user: "0x1234567890123456789012345678901234567890",
      };

      const result = ExactHyperliquidPayloadSchema.safeParse(payload);
      expect(result.success).toBe(false);
    });
  });

  describe("HyperliquidErrorReasons", () => {
    it("should contain all expected error reasons", () => {
      expect(HyperliquidErrorReasons).toContain("invalid_exact_hl_payload");
      expect(HyperliquidErrorReasons).toContain("invalid_exact_hl_payload_signature");
      expect(HyperliquidErrorReasons).toContain("invalid_exact_hl_payload_asset_mismatch");
      expect(HyperliquidErrorReasons).toContain("invalid_exact_hl_payload_recipient_mismatch");
      expect(HyperliquidErrorReasons).toContain("invalid_exact_hl_payload_amount_mismatch");
      expect(HyperliquidErrorReasons).toContain("invalid_exact_hl_network");
      expect(HyperliquidErrorReasons).toContain("hl_exchange_error");
      expect(HyperliquidErrorReasons).toContain("hl_tx_not_found");
      expect(HyperliquidErrorReasons).toContain("hl_tx_unconfirmed");
    });
  });

  describe("ExactHyperliquidPayload type", () => {
    it("should be assignable from valid object", () => {
      const payload: ExactHyperliquidPayload = {
        action: { type: "spotSend" },
        signature: "0xsig",
        nonce: 123,
        user: "0x1234567890123456789012345678901234567890",
      };
      expect(payload.action).toBeDefined();
      expect(payload.nonce).toBe(123);
    });
  });
});
