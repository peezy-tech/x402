import { describe, it, expect, beforeEach, vi } from "vitest";
import { ExactHyperliquidScheme } from "../../../src/exact/client/scheme";
import type { ClientHyperliquidSigner } from "../../../src/signer";
import { PaymentRequirements } from "@x402/core/types";
import { HYPERLIQUID_MAINNET, HYPERLIQUID_TESTNET } from "../../../src/constants";

vi.mock("@nktkas/hyperliquid/signing", () => ({
  signUserSignedAction: vi.fn().mockResolvedValue({
    r: "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
    s: "0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321",
    v: 27,
  }),
}));

vi.mock("@nktkas/hyperliquid/api/exchange", () => ({
  parser: () => (input: any) => input,
  SpotSendRequest: {},
  SpotSendTypes: {},
}));

describe("ExactHyperliquidScheme (Client)", () => {
  let client: ExactHyperliquidScheme;
  let mockSigner: ClientHyperliquidSigner;

  beforeEach(() => {
    mockSigner = {
      address: "0x1234567890123456789012345678901234567890",
    } as any;
    client = new ExactHyperliquidScheme(mockSigner);
  });

  describe("Construction", () => {
    it("should create instance with signer", () => {
      expect(client).toBeDefined();
      expect(client.scheme).toBe("exact");
    });
  });

  describe("createPaymentPayload", () => {
    it("should create payment payload with correct structure", async () => {
      const requirements: PaymentRequirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        amount: "1000000",
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      const result = await client.createPaymentPayload(2, requirements);

      expect(result.x402Version).toBe(2);
      expect(result.payload).toBeDefined();
      expect(result.payload.action).toBeDefined();
      expect(result.payload.signature).toBeDefined();
      expect(result.payload.nonce).toBeDefined();
      expect(result.payload.user).toBe(mockSigner.address);
    });

    it("should use correct destination from requirements.payTo", async () => {
      const payToAddress = "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0";
      const requirements: PaymentRequirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        amount: "1000000",
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: payToAddress,
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      const result = await client.createPaymentPayload(2, requirements);

      const action = result.payload.action as Record<string, unknown>;
      expect(action.destination).toBe(payToAddress);
    });

    it("should format decimal amount correctly", async () => {
      const requirements: PaymentRequirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        amount: "1500000",
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      const result = await client.createPaymentPayload(2, requirements);

      const action = result.payload.action as Record<string, unknown>;
      expect(action.amount).toBe("1.5");
    });

    it("should handle mainnet network", async () => {
      const requirements: PaymentRequirements = {
        scheme: "exact",
        network: HYPERLIQUID_MAINNET,
        amount: "1000000",
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      const result = await client.createPaymentPayload(2, requirements);

      const action = result.payload.action as Record<string, unknown>;
      expect(action.hyperliquidChain).toBe("Mainnet");
    });

    it("should handle testnet network", async () => {
      const requirements: PaymentRequirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        amount: "1000000",
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      const result = await client.createPaymentPayload(2, requirements);

      const action = result.payload.action as Record<string, unknown>;
      expect(action.hyperliquidChain).toBe("Testnet");
    });

    it("should use signer address as user", async () => {
      const requirements: PaymentRequirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        amount: "1000000",
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      const result = await client.createPaymentPayload(2, requirements);

      expect(result.payload.user).toBe(mockSigner.address);
    });

    it("should generate unique nonces", async () => {
      const requirements: PaymentRequirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        amount: "1000000",
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      const result1 = await client.createPaymentPayload(2, requirements);
      await new Promise(r => setTimeout(r, 5));
      const result2 = await client.createPaymentPayload(2, requirements);

      expect(result1.payload.nonce).not.toBe(result2.payload.nonce);
    });

    it("should throw if signer has no address", async () => {
      const badSigner = {} as any;
      const badClient = new ExactHyperliquidScheme(badSigner);

      const requirements: PaymentRequirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        amount: "1000000",
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      await expect(badClient.createPaymentPayload(2, requirements)).rejects.toThrow(
        "Hyperliquid wallet missing address",
      );
    });
  });
});
