import { describe, it, expect } from "vitest";
import {
  HYPERLIQUID_MAINNET,
  HYPERLIQUID_TESTNET,
  SupportedHyperliquidNetworks,
  HyperliquidNetworkToChainName,
  HyperliquidNetworkConfigs,
  getExchangeBaseUrl,
  isHyperliquidNetwork,
} from "../../src/constants";

describe("Hyperliquid Constants", () => {
  describe("Network identifiers", () => {
    it("should have correct mainnet identifier", () => {
      expect(HYPERLIQUID_MAINNET).toBe("hyperliquid:mainnet");
    });

    it("should have correct testnet identifier", () => {
      expect(HYPERLIQUID_TESTNET).toBe("hyperliquid:testnet");
    });

    it("should include both networks in SupportedHyperliquidNetworks", () => {
      expect(SupportedHyperliquidNetworks).toContain(HYPERLIQUID_MAINNET);
      expect(SupportedHyperliquidNetworks).toContain(HYPERLIQUID_TESTNET);
      expect(SupportedHyperliquidNetworks).toHaveLength(2);
    });
  });

  describe("HyperliquidNetworkToChainName", () => {
    it("should map testnet to 'Testnet'", () => {
      expect(HyperliquidNetworkToChainName[HYPERLIQUID_TESTNET]).toBe("Testnet");
    });

    it("should map mainnet to 'Mainnet'", () => {
      expect(HyperliquidNetworkToChainName[HYPERLIQUID_MAINNET]).toBe("Mainnet");
    });
  });

  describe("HyperliquidNetworkConfigs", () => {
    it("should have config for testnet", () => {
      const config = HyperliquidNetworkConfigs[HYPERLIQUID_TESTNET];
      expect(config).toBeDefined();
      expect(config.token).toBe("USDC:0xeb62eee3685fc4c43992febcd9e75443");
      expect(config.decimals).toBe(6);
      expect(config.signatureChainId).toMatch(/^0x/);
    });

    it("should have config for mainnet", () => {
      const config = HyperliquidNetworkConfigs[HYPERLIQUID_MAINNET];
      expect(config).toBeDefined();
      expect(config.token).toBe("USDC:0xeb62eee3685fc4c43992febcd9e75443");
      expect(config.decimals).toBe(6);
      expect(config.signatureChainId).toMatch(/^0x/);
    });
  });

  describe("getExchangeBaseUrl", () => {
    it("should return testnet URL for testnet network", () => {
      const url = getExchangeBaseUrl(HYPERLIQUID_TESTNET);
      expect(url).toBe("https://api.hyperliquid-testnet.xyz/exchange");
    });

    it("should return mainnet URL for mainnet network", () => {
      const url = getExchangeBaseUrl(HYPERLIQUID_MAINNET);
      expect(url).toBe("https://api.hyperliquid.xyz/exchange");
    });
  });

  describe("isHyperliquidNetwork", () => {
    it("should return true for valid hyperliquid networks", () => {
      expect(isHyperliquidNetwork("hyperliquid:mainnet")).toBe(true);
      expect(isHyperliquidNetwork("hyperliquid:testnet")).toBe(true);
    });

    it("should return false for non-hyperliquid networks", () => {
      expect(isHyperliquidNetwork("eip155:1")).toBe(false);
      expect(isHyperliquidNetwork("solana:mainnet")).toBe(false);
      expect(isHyperliquidNetwork("hyperliquid")).toBe(false);
    });
  });
});
