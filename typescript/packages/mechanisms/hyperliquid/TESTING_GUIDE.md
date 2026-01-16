# Hyperliquid Mechanism Testing Guide

This guide provides detailed instructions for implementing tests for the `@x402/hyperliquid` mechanism package. The test structure mirrors `@x402/evm` tests in `/packages/mechanisms/evm/test/`.

## Test Directory Structure

Create the following directory structure:

```
packages/mechanisms/hyperliquid/test/
├── unit/
│   ├── constants.test.ts
│   ├── types.test.ts
│   ├── utils.test.ts
│   ├── signer.test.ts
│   ├── index.test.ts
│   ├── server.test.ts
│   └── exact/
│       ├── client.test.ts
│       └── facilitator.test.ts
└── integrations/
    └── exact-hyperliquid.test.ts
```

---

## Unit Tests

### 1. `test/unit/constants.test.ts`

Test the network constants, configurations, and helper functions.

```typescript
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
```

---

### 2. `test/unit/types.test.ts`

Test the Zod schemas and type definitions.

```typescript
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
```

---

### 3. `test/unit/utils.test.ts`

Test utility functions.

```typescript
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
```

---

### 4. `test/unit/signer.test.ts`

Test signer converters.

```typescript
import { describe, it, expect } from "vitest";
import { toClientHyperliquidSigner } from "../../src/signer";
import type { ClientHyperliquidSigner } from "../../src/signer";

describe("Hyperliquid Signer Converters", () => {
  describe("toClientHyperliquidSigner", () => {
    it("should return the same signer (identity function)", () => {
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
```

---

### 5. `test/unit/index.test.ts`

Test package exports.

```typescript
import { describe, it, expect } from "vitest";
import { ExactHyperliquidScheme } from "../../src";
import { ExactHyperliquidScheme as ClientExactHyperliquidScheme } from "../../src/exact/client/scheme";
import { ExactHyperliquidScheme as ServerExactHyperliquidScheme } from "../../src/exact/server/scheme";
import { ExactHyperliquidScheme as FacilitatorExactHyperliquidScheme } from "../../src/exact/facilitator/scheme";

describe("@x402/hyperliquid", () => {
  it("should export ExactHyperliquidScheme", () => {
    expect(ExactHyperliquidScheme).toBeDefined();
    expect(typeof ExactHyperliquidScheme).toBe("function");
  });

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
```

---

### 6. `test/unit/server.test.ts`

Test the server scheme (price parsing and requirement enhancement).

```typescript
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
        expect(result.amount).toBe("100000"); // 0.10 USDC = 100000 smallest units (6 decimals)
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
        expect(result.amount).toBe("100500000"); // 100.50 USDC
      });

      it("should handle whole numbers", async () => {
        const result = await server.parsePrice("1", network);
        expect(result.amount).toBe("1000000"); // 1 USDC
      });

      it("should avoid floating-point rounding error", async () => {
        const result = await server.parsePrice("$4.02", network);
        expect(result.amount).toBe("4020000"); // 4.02 USDC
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
```

---

### 7. `test/unit/exact/client.test.ts`

Test the client scheme.

```typescript
import { describe, it, expect, beforeEach, vi } from "vitest";
import { ExactHyperliquidScheme } from "../../../src/exact/client/scheme";
import type { ClientHyperliquidSigner } from "../../../src/signer";
import { PaymentRequirements } from "@x402/core/types";
import { HYPERLIQUID_MAINNET, HYPERLIQUID_TESTNET } from "../../../src/constants";

// Mock the hyperliquid signing module
vi.mock("@nktkas/hyperliquid/signing", () => ({
  signUserSignedAction: vi.fn().mockResolvedValue({
    r: "0x1234567890abcdef1234567890abcdef1234567890abcdef1234567890abcdef",
    s: "0xfedcba0987654321fedcba0987654321fedcba0987654321fedcba0987654321",
    v: 27,
  }),
}));

// Mock the hyperliquid exchange parser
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

      expect(result.payload.action.destination).toBe(payToAddress);
    });

    it("should format decimal amount correctly", async () => {
      const requirements: PaymentRequirements = {
        scheme: "exact",
        network: HYPERLIQUID_TESTNET,
        amount: "1500000", // 1.5 USDC in atomic units
        asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
        payTo: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        maxTimeoutSeconds: 300,
        extra: { decimals: 6 },
      };

      const result = await client.createPaymentPayload(2, requirements);

      // Should convert 1500000 atomic units to "1.5" decimal
      expect(result.payload.action.amount).toBe("1.5");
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

      expect(result.payload.action.hyperliquidChain).toBe("Mainnet");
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

      expect(result.payload.action.hyperliquidChain).toBe("Testnet");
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
      // Small delay to ensure different timestamp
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
```

---

### 8. `test/unit/exact/facilitator.test.ts`

Test the facilitator scheme (verify and settle).

```typescript
import { describe, it, expect, beforeEach, vi } from "vitest";
import { ExactHyperliquidScheme } from "../../../src/exact/facilitator/scheme";
import { PaymentRequirements, PaymentPayload } from "@x402/core/types";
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

      const result = await facilitator.verify(validPayload, badRequirements as any);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_network");
    });

    it("should reject missing action", async () => {
      const badPayload = {
        ...validPayload,
        payload: { ...validPayload.payload, action: null },
      };

      const result = await facilitator.verify(badPayload as any, validRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_payload");
    });

    it("should reject recipient mismatch", async () => {
      const badPayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...validPayload.payload.action,
            destination: "0x0000000000000000000000000000000000000000",
          },
        },
      };

      const result = await facilitator.verify(badPayload, validRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_payload_recipient_mismatch");
    });

    it("should reject asset mismatch", async () => {
      const badPayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...validPayload.payload.action,
            token: "ETH:0x0000000000000000000000000000000000000000",
          },
        },
      };

      const result = await facilitator.verify(badPayload, validRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_payload_asset_mismatch");
    });

    it("should reject insufficient amount", async () => {
      const badPayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...validPayload.payload.action,
            amount: "0.5", // Less than required 1
          },
        },
      };

      const result = await facilitator.verify(badPayload, validRequirements);

      expect(result.isValid).toBe(false);
      expect(result.invalidReason).toBe("invalid_exact_hl_payload_amount_mismatch");
    });

    it("should reject expired TTL", async () => {
      const expiredPayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...validPayload.payload.action,
            time: Date.now() - 400000, // Expired (over 300 seconds ago)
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
      const mixedCasePayload = {
        ...validPayload,
        payload: {
          ...validPayload.payload,
          action: {
            ...validPayload.payload.action,
            destination: "0x742D35CC6634C0532925A3B844BC9E7595F0BEB0", // Uppercase
          },
        },
      };

      const result = await facilitator.verify(mixedCasePayload, validRequirements);

      expect(result.isValid).toBe(true);
    });
  });

  describe("settle", () => {
    // Note: settle tests require mocking fetch and the InfoClient
    // These tests verify the settle logic without hitting real APIs

    it("should re-verify before settling", async () => {
      const badRequirements: PaymentRequirements = {
        scheme: "exact",
        network: "eip155:1" as any, // Invalid network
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
```

---

## Integration Tests

### `test/integrations/exact-hyperliquid.test.ts`

Integration tests require environment variables for real Hyperliquid testing.

```typescript
import { beforeEach, describe, expect, it } from "vitest";
import { x402Client } from "@x402/core/client";
import { x402Facilitator } from "@x402/core/facilitator";
import { x402ResourceServer, FacilitatorClient } from "@x402/core/server";
import {
  Network,
  PaymentPayload,
  PaymentRequirements,
  VerifyResponse,
  SettleResponse,
  SupportedResponse,
} from "@x402/core/types";
import { ExactHyperliquidScheme as ExactHyperliquidClient } from "../../src/exact/client/scheme";
import { ExactHyperliquidScheme as ExactHyperliquidServer } from "../../src/exact/server/scheme";
import { ExactHyperliquidScheme as ExactHyperliquidFacilitator } from "../../src/exact/facilitator/scheme";
import { HYPERLIQUID_TESTNET } from "../../src/constants";
import { privateKeyToAccount } from "viem/accounts";

// Load private key from environment
const CLIENT_PRIVATE_KEY = process.env.HYPERLIQUID_CLIENT_PRIVATE_KEY as `0x${string}`;

// Skip integration tests if private key not provided
const describeIntegration = CLIENT_PRIVATE_KEY ? describe : describe.skip;

/**
 * Hyperliquid Facilitator Client wrapper
 */
class HyperliquidFacilitatorClient implements FacilitatorClient {
  readonly scheme = "exact";
  readonly network = HYPERLIQUID_TESTNET;
  readonly x402Version = 2;

  constructor(private readonly facilitator: x402Facilitator) {}

  verify(
    paymentPayload: PaymentPayload,
    paymentRequirements: PaymentRequirements,
  ): Promise<VerifyResponse> {
    return this.facilitator.verify(paymentPayload, paymentRequirements);
  }

  settle(
    paymentPayload: PaymentPayload,
    paymentRequirements: PaymentRequirements,
  ): Promise<SettleResponse> {
    return this.facilitator.settle(paymentPayload, paymentRequirements);
  }

  getSupported(): Promise<SupportedResponse> {
    return Promise.resolve(this.facilitator.getSupported());
  }
}

/**
 * Build Hyperliquid payment requirements for testing
 */
function buildHyperliquidPaymentRequirements(
  payTo: string,
  amount: string,
  network: Network = HYPERLIQUID_TESTNET,
): PaymentRequirements {
  return {
    scheme: "exact",
    network,
    asset: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
    amount,
    payTo,
    maxTimeoutSeconds: 3600,
    extra: {
      decimals: 6,
      tokenSymbol: "USDC",
    },
  };
}

describeIntegration("Hyperliquid Integration Tests", () => {
  describe("x402Client / x402ResourceServer / x402Facilitator - Hyperliquid Flow", () => {
    let client: x402Client;
    let server: x402ResourceServer;
    let clientAddress: `0x${string}`;

    beforeEach(async () => {
      // Create client account from environment variable
      const clientAccount = privateKeyToAccount(CLIENT_PRIVATE_KEY);
      clientAddress = clientAccount.address;

      const hyperliquidClient = new ExactHyperliquidClient(clientAccount);
      client = new x402Client().register(HYPERLIQUID_TESTNET, hyperliquidClient);

      // Create facilitator
      const facilitator = new x402Facilitator().register(
        HYPERLIQUID_TESTNET,
        new ExactHyperliquidFacilitator(),
      );

      // Create resource server
      server = new x402ResourceServer({
        facilitatorClient: new HyperliquidFacilitatorClient(facilitator),
      }).register(HYPERLIQUID_TESTNET, new ExactHyperliquidServer());
    });

    it("should create valid payment payload", async () => {
      const requirements = buildHyperliquidPaymentRequirements(
        "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        "100000", // 0.1 USDC
      );

      const payload = await client.createPaymentPayload(requirements);

      expect(payload.x402Version).toBe(2);
      expect(payload.payload).toBeDefined();
      expect(payload.payload.user).toBe(clientAddress);
    });

    it("should verify payment payload", async () => {
      const requirements = buildHyperliquidPaymentRequirements(
        "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
        "100000",
      );

      const payload = await client.createPaymentPayload(requirements);

      const fullPayload: PaymentPayload = {
        ...payload,
        accepted: requirements,
        resource: { url: "test", description: "", mimeType: "" },
      };

      const result = await server.verify(fullPayload, requirements);

      expect(result.isValid).toBe(true);
      expect(result.payer).toBe(clientAddress);
    });
  });
});
```

---

## Running Tests

### Package.json Scripts

Ensure the `package.json` has test scripts:

```json
{
  "scripts": {
    "test": "vitest run",
    "test:watch": "vitest",
    "test:integration": "vitest run test/integrations"
  }
}
```

### Running Unit Tests

```bash
# From packages/mechanisms/hyperliquid/
pnpm test

# Or from workspace root
pnpm --filter @x402/hyperliquid test
```

### Running Integration Tests

```bash
# Set environment variables
export HYPERLIQUID_CLIENT_PRIVATE_KEY="0x..."

# Run integration tests
pnpm --filter @x402/hyperliquid test:integration
```

---

## Test Coverage Checklist

### Unit Tests

- [x] `constants.test.ts` - Network constants, configs, URLs
- [x] `types.test.ts` - Zod schemas, type validation
- [x] `utils.test.ts` - Utility functions
- [x] `signer.test.ts` - Signer converters
- [x] `index.test.ts` - Package exports
- [x] `server.test.ts` - Price parsing, requirement enhancement
- [x] `exact/client.test.ts` - Payment payload creation
- [x] `exact/facilitator.test.ts` - Verify and settle logic

### Integration Tests

- [x] `exact-hyperliquid.test.ts` - End-to-end flow with real signers

---

## Mocking Strategy

### Client Tests
- Mock `@nktkas/hyperliquid/signing` to avoid real signing
- Mock `@nktkas/hyperliquid/api/exchange` parser

### Facilitator Tests
- Mock `fetch` for exchange API calls
- Mock `InfoClient` for transaction lookups
- Use fixed timestamps for TTL tests

### Integration Tests
- Use real private keys (testnet only)
- Skip if environment variables not set
- Test against Hyperliquid testnet API
