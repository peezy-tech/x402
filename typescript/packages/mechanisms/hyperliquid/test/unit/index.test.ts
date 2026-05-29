import { describe, it, expect } from "vitest";
import {
  ExactHyperliquidScheme as ClientExactHyperliquidScheme,
} from "../../src/exact/client/scheme";
import {
  ExactHyperliquidScheme as ServerExactHyperliquidScheme,
} from "../../src/exact/server/scheme";
import {
  ExactHyperliquidScheme as FacilitatorExactHyperliquidScheme,
} from "../../src/exact/facilitator/scheme";

describe("@x402/hyperliquid package exports", () => {
  it("should create client instance", () => {
    const mockSigner = {
      address: "0x1234567890123456789012345678901234567890",
    } as any;
    const client = new ClientExactHyperliquidScheme(mockSigner);
    expect(client.scheme).toBe("exact");
  });

  it("should create server instance", () => {
    const server = new ServerExactHyperliquidScheme();
    expect(server.scheme).toBe("exact");
  });

  it("should create facilitator instance", () => {
    const facilitator = new FacilitatorExactHyperliquidScheme();
    expect(facilitator.scheme).toBe("exact");
    expect(facilitator.caipFamily).toBe("hyperliquid:*");
  });
});
