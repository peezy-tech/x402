import { describe, it, expect } from "vitest";
import { ExactHyperliquidScheme } from "../../src/exact/server/scheme";
import { HYPERLIQUID_MAINNET, HYPERLIQUID_TESTNET } from "../../src/constants";

describe("ExactHyperliquidScheme (Server)", () => {
  const server = new ExactHyperliquidScheme();

  describe("parsePrice", () => {
    describe("Hyperliquid testnet network", () => {
      const network = HYPERLIQUID_TESTNET;

      it("should parse dollar string prices", async () => {
        const result = await server.parsePrice("$0.10", network);
        expect(result.amount).toBe("100000");
        expect(result.asset).toBe("USDC:0xeb62eee3685fc4c43992febcd9e75443");
        expect(result.extra).toEqual({ decimals: 6, tokenSymbol: "USDC" });
      });

      it("should parse simple number string prices", async () => {
        const result = await server.parsePrice("0.10", network);
        expect(result.amount).toBe("100000");
        expect(result.asset).toBe("USDC:0xeb62eee3685fc4c43992febcd9e75443");
      });

      it("should parse number prices", async () => {
        const result = await server.parsePrice(0.1, network);
        expect(result.amount).toBe("100000");
        expect(result.asset).toBe("USDC:0xeb62eee3685fc4c43992febcd9e75443");
      });

      it("should handle larger amounts", async () => {
        const result = await server.parsePrice("100.50", network);
        expect(result.amount).toBe("100500000");
      });

      it("should handle whole numbers", async () => {
        const result = await server.parsePrice("1", network);
        expect(result.amount).toBe("1000000");
      });

      it("should avoid floating-point rounding error", async () => {
        const result = await server.parsePrice("$4.02", network);
        expect(result.amount).toBe("4020000");
      });
    });

    describe("Hyperliquid mainnet network", () => {
      const network = HYPERLIQUID_MAINNET;

      it("should use correct USDC token", async () => {
        const result = await server.parsePrice("1.00", network);
        expect(result.asset).toBe("USDC:0xeb62eee3685fc4c43992febcd9e75443");
        expect(result.amount).toBe("1000000");
        expect(result.extra).toEqual({ decimals: 6, tokenSymbol: "USDC" });
      });
    });

    describe("pre-parsed price objects", () => {
      it("should pass through pre-parsed price objects", async () => {
        const result = await server.parsePrice(
          {
            amount: "123456",
            asset: "CUSTOM:0x1234567890123456789012345678901234567890",
            extra: { foo: "bar" },
          },
          HYPERLIQUID_TESTNET,
        );
        expect(result.amount).toBe("123456");
        expect(result.asset).toBe("CUSTOM:0x1234567890123456789012345678901234567890");
        expect(result.extra).toEqual({ foo: "bar" });
      });
    });

    describe("error cases", () => {
      it("should throw for unsupported networks", async () => {
        await expect(
          async () => await server.parsePrice("1.00", "eip155:1"),
        ).rejects.toThrow("Unsupported Hyperliquid network");
      });
    });
  });

  describe("enhancePaymentRequirements", () => {
    it("should add decimals and signatureChainId to extra", async () => {
      const requirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        amount: "100000",
        payTo: "0x9876543210987654321098765432109876543210",
        maxTimeoutSeconds: 3600,
        extra: {},
      };

      const result = await server.enhancePaymentRequirements(
        requirements as never,
        {
          x402Version: 2,
          scheme: "exact",
          network: HYPERLIQUID_TESTNET,
        },
        [],
      );

      expect(result.extra?.decimals).toBe(6);
      expect(result.extra?.signatureChainId).toBeDefined();
    });

    it("should preserve existing extra fields", async () => {
      const requirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        amount: "100000",
        payTo: "0x9876543210987654321098765432109876543210",
        maxTimeoutSeconds: 3600,
        extra: { customField: "value" },
      };

      const result = await server.enhancePaymentRequirements(
        requirements as never,
        {
          x402Version: 2,
          scheme: "exact",
          network: HYPERLIQUID_TESTNET,
        },
        [],
      );

      expect(result.extra?.customField).toBe("value");
      expect(result.extra?.decimals).toBe(6);
    });
  });
});
