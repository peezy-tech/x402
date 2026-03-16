import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  assertHyperliquidNetwork,
  getHyperliquidChainName,
  createInfoClient,
} from "../../src/utils";
import { HYPERLIQUID_MAINNET, HYPERLIQUID_TESTNET } from "../../src/constants";

describe("Hyperliquid Utils", () => {
  describe("assertHyperliquidNetwork", () => {
    it("should not throw for valid hyperliquid:mainnet", () => {
      expect(() => assertHyperliquidNetwork(HYPERLIQUID_MAINNET)).not.toThrow();
    });

    it("should not throw for valid hyperliquid:testnet", () => {
      expect(() => assertHyperliquidNetwork(HYPERLIQUID_TESTNET)).not.toThrow();
    });

    it("should throw for EVM network", () => {
      expect(() => assertHyperliquidNetwork("eip155:1")).toThrow("Unsupported Hyperliquid network");
    });

    it("should throw for Solana network", () => {
      expect(() => assertHyperliquidNetwork("solana:mainnet")).toThrow("Unsupported Hyperliquid network");
    });

    it("should throw for invalid hyperliquid network format", () => {
      expect(() => assertHyperliquidNetwork("hyperliquid")).toThrow("Unsupported Hyperliquid network");
      expect(() => assertHyperliquidNetwork("hyperliquid:invalid")).toThrow("Unsupported Hyperliquid network");
    });
  });

  describe("getHyperliquidChainName", () => {
    it("should return 'Mainnet' for mainnet network", () => {
      expect(getHyperliquidChainName(HYPERLIQUID_MAINNET)).toBe("Mainnet");
    });

    it("should return 'Testnet' for testnet network", () => {
      expect(getHyperliquidChainName(HYPERLIQUID_TESTNET)).toBe("Testnet");
    });

    it("should throw for invalid network", () => {
      expect(() => getHyperliquidChainName("eip155:1")).toThrow();
    });
  });

  describe("createInfoClient", () => {
    it("should create InfoClient for testnet", () => {
      const client = createInfoClient(HYPERLIQUID_TESTNET);
      expect(client).toBeDefined();
    });

    it("should create InfoClient for mainnet", () => {
      const client = createInfoClient(HYPERLIQUID_MAINNET);
      expect(client).toBeDefined();
    });

    it("should throw for invalid network", () => {
      expect(() => createInfoClient("eip155:1")).toThrow();
    });
  });
});
