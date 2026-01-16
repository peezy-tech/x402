import { describe, it, expect } from "vitest";
import { toClientHyperliquidSigner } from "../../src/signer";
import type { ClientHyperliquidSigner } from "../../src/signer";

describe("Hyperliquid Signer Converters", () => {
  describe("toClientHyperliquidSigner", () => {
    it("should return same signer (identity function)", () => {
      const mockSigner: ClientHyperliquidSigner = {
        address: "0x1234567890123456789012345678901234567890",
      } as any;

      const result = toClientHyperliquidSigner(mockSigner);
      expect(result).toBe(mockSigner);
    });

    it("should preserve address from signer", () => {
      const mockSigner: ClientHyperliquidSigner = {
        address: "0xabcdef1234567890abcdef1234567890abcdef12",
      } as any;

      const result = toClientHyperliquidSigner(mockSigner);
      expect(result.address).toBe("0xabcdef1234567890abcdef1234567890abcdef12");
    });

    it("should handle signer with account.address", () => {
      const mockSigner: ClientHyperliquidSigner = {
        account: { address: "0x1234567890123456789012345678901234567890" },
      } as any;

      const result = toClientHyperliquidSigner(mockSigner);
      expect(result.account?.address).toBe("0x1234567890123456789012345678901234567890");
    });
  });
});
