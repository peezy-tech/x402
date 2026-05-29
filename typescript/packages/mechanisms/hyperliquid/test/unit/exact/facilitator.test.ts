import { describe, it, expect, beforeEach, vi } from "vitest";
import { ExactHyperliquidScheme } from "../../../src/exact/facilitator/scheme";
import { PaymentPayload, PaymentRequirements } from "@x402/core/types";
import { HYPERLIQUID_MAINNET, HYPERLIQUID_TESTNET } from "../../../src/constants";

describe("ExactHyperliquidScheme (Facilitator)", () => {
  let facilitator: ExactHyperliquidScheme;

  beforeEach(() => {
    facilitator = new ExactHyperliquidScheme();
    vi.clearAllMocks();
  });

  describe("Construction", () => {
    it("should create instance", () => {
      expect(facilitator).toBeDefined();
      expect(facilitator.scheme).toBe("exact");
      expect(facilitator.caipFamily).toBe("hyperliquid:*");
    });

    it("should return empty signers array", () => {
      expect(facilitator.getSigners(HYPERLIQUID_TESTNET)).toEqual([]);
    });

    it("should return undefined for getExtra", () => {
      expect(facilitator.getExtra(HYPERLIQUID_TESTNET)).toBeUndefined();
    });
  });

  describe("verify", () => {
    const validRequirements: PaymentRequirements = {
      scheme: "exact",
      network: HYPERLIQUID_TESTNET,
      amount: "1000000",
      asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
      payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
      maxTimeoutSeconds: 300,
      extra: { decimals: 6 },
    };

    const validPayload: PaymentPayload = {
      x402Version: 2,
      payload: {
        action: {
          type: "spotSend",
          destination: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
          token: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
          amount: "1",
          time: Date.now(),
        },
        signature: "0xabcdef",
        nonce: 123456789,
        user: "0x1234567890123456789012345678901234567890",
      },
      accepted: validRequirements,
      resource: { url: "", description: "", mimeType: "" },
    };

    it("should return valid for correct payload", async () => {
      const result = await facilitator.verify(validPayload, validRequirements);

      expect(result.isValid).toBe(true);
      expect(result.payer).toBe(validPayload.payload.user);
    });

    it("should reject invalid network", async () => {
      const badRequirements = { ...validRequirements, network: "eip155:1" };
      const badPayload = {
        ...validPayload,
        accepted: badRequirements,
      };

      const result = await facilitator.verify(badPayload as any, badRequirements as any);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_network");
    });

    it("should reject missing action", async () => {
      const badPayload = {
        ...validPayload,
        payload: { ...validPayload.payload, action: null as any },
      };

      const result = await facilitator.verify(badPayload as any, validRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_payload");
    });

    it("should reject recipient mismatch", async () => {
      const action = validPayload.payload.action as Record<string, unknown>;
      const badPayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...action,
            destination: "0x0000000000000000000000000000000000000000",
          },
        },
      };

      const result = await facilitator.verify(badPayload, validRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_payload_recipient_mismatch");
    });

    it("should reject asset mismatch", async () => {
      const action = validPayload.payload.action as Record<string, unknown>;
      const badPayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...action,
            token: "ETH:0x0000000000000000000000000000000000000000",
          },
        },
      };

      const result = await facilitator.verify(badPayload, validRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_payload_asset_mismatch");
    });

    it("should reject insufficient amount", async () => {
      const action = validPayload.payload.action as Record<string, unknown>;
      const badPayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...action,
            amount: "0.5",
          },
        },
      };

      const result = await facilitator.verify(badPayload, validRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_payload_amount_mismatch");
    });

    it("should reject expired TTL", async () => {
      const action = validPayload.payload.action as Record<string, unknown>;
      const expiredPayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...action,
            time: Date.now() - 400000,
          },
        },
      };

      const result = await facilitator.verify(expiredPayload, validRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("payment_expired");
    });

    it("should include payer in response", async () => {
      const result = await facilitator.verify(validPayload, validRequirements);

      expect(result.payer).toBe(validPayload.payload.user);
    });

    it("should handle case-insensitive address comparison", async () => {
      const action = validPayload.payload.action as Record<string, unknown>;
      const mixedCasePayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...action,
            destination: "0x742D35CC6634C0532925A3B844BC9E7595F0BEB0",
          },
        },
      };

      const result = await facilitator.verify(mixedCasePayload, validRequirements);

      expect(result.isValid).toBe(true);
    });
  });

  describe("settle", () => {
    it("should re-verify before settling", async () => {
      const badRequirements: PaymentRequirements = {
        scheme: "exact",
        network: "eip155:1" as any,
        amount: "1000000",
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      const payload: PaymentPayload = {
        x402Version: 2,
        payload: {
          action: { destination: "0x742d35", token: "USDC", amount: "1", time: Date.now() },
          signature: "0xabcdef",
          nonce: 123,
          user: "0x1234567890123456789012345678901234567890",
        },
        accepted: badRequirements,
        resource: { url: "", description: "", mimeType: "" },
      };

      const result = await facilitator.settle(payload, badRequirements);

      expect(result.success).toBe(false);
      expect(result.errorReason).toBe("invalid_exact_hl_network");
    });
  });
});
