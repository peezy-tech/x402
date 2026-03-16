# Hyperliquid Integration Migration Plan: peezy.tech to x402 v2

This document provides a detailed implementation plan for migrating the Hyperliquid L1 integration from the `peezy.tech` branch to x402 v2 (current `main` branch).

## Executive Summary

The Hyperliquid integration must be restructured to conform to x402 v2's modular architecture:

| Aspect | peezy.tech (v1) | main (v2) |
|--------|-----------------|-----------|
| Package structure | Monolithic `@peezy.tech/x402` | Split: `@x402/core`, `@x402/evm`, `@x402/svm`, `@x402/paywall` |
| Chain types | Network enum with string identifiers (`"hyperliquid"`, `"hyperliquid-testnet"`) | CAIP-2-like format (`"hyperliquid:mainnet"`, `"hyperliquid:testnet"`) |
| Scheme implementation | Function exports (`verify()`, `settle()`, `createPaymentHeader()`) | Class-based (`ExactEvmScheme`, `ExactSvmScheme` implementing interfaces) |
| Paywall | Embedded in main package (`src/paywall/`) | Separate `@x402/paywall` package with network handlers |
| Registration | Implicit via facilitator routing | Explicit registration via `register()` methods |
| V1 compatibility | N/A | Not needed - Hyperliquid is v2-only |

---

## Source Files Inventory (peezy.tech branch)

### Core Hyperliquid Files to Migrate

| Source File (peezy.tech) | Purpose | Target Location (v2) |
|--------------------------|---------|----------------------|
| `packages/x402/src/schemes/exact/hyperliquid/client.ts` | Payment header creation | `packages/mechanisms/hyperliquid/src/exact/client/scheme.ts` |
| `packages/x402/src/schemes/exact/hyperliquid/facilitator/verify.ts` | Payment verification | `packages/mechanisms/hyperliquid/src/exact/facilitator/scheme.ts` |
| `packages/x402/src/schemes/exact/hyperliquid/facilitator/settle.ts` | Payment settlement | `packages/mechanisms/hyperliquid/src/exact/facilitator/scheme.ts` |
| `packages/x402/src/shared/hyperliquid/index.ts` | Shared utilities | `packages/mechanisms/hyperliquid/src/utils.ts` |
| `packages/x402/src/paywall/src/HyperliquidPaywall.tsx` | Paywall UI component | `packages/http/paywall/src/hyperliquid/paywall.tsx` |
| `packages/x402/src/types/shared/network.ts` (HL parts) | Network types/constants | `packages/mechanisms/hyperliquid/src/constants.ts` |
| `packages/x402/src/types/verify/x402Specs.ts` (HL parts) | Payload schemas | `packages/mechanisms/hyperliquid/src/types.ts` |

### Test Files to Migrate

| Source File | Target Location |
|-------------|-----------------|
| `packages/x402/src/schemes/exact/hyperliquid/client.test.ts` | `packages/mechanisms/hyperliquid/src/exact/client/scheme.test.ts` |
| `packages/x402/src/schemes/exact/hyperliquid/facilitator/verify.test.ts` | `packages/mechanisms/hyperliquid/src/exact/facilitator/scheme.test.ts` |
| `packages/x402/src/schemes/exact/hyperliquid/facilitator/settle.test.ts` | `packages/mechanisms/hyperliquid/src/exact/facilitator/scheme.test.ts` |

---

## Implementation Tasks

### Phase 1: Create New Mechanism Package

#### 1.1 Create Package Structure

Create new package at `packages/mechanisms/hyperliquid/`:

```
packages/mechanisms/hyperliquid/
├── package.json
├── tsconfig.json
├── tsup.config.ts
├── src/
│   ├── index.ts
│   ├── constants.ts
│   ├── types.ts
│   ├── utils.ts
│   ├── signer.ts
│   └── exact/
│       ├── index.ts
│       ├── client/
│       │   ├── index.ts
│       │   └── scheme.ts
│       ├── server/
│       │   ├── index.ts
│       │   ├── scheme.ts
│       │   └── register.ts
│       └── facilitator/
│           ├── index.ts
│           ├── scheme.ts
│           └── register.ts
```

#### 1.2 Create package.json

```json
{
  "name": "@x402/hyperliquid",
  "version": "2.1.0",
  "main": "./dist/cjs/index.js",
  "module": "./dist/esm/index.mjs",
  "types": "./dist/cjs/index.d.ts",
  "scripts": {
    "build": "tsup",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "@nktkas/hyperliquid": "^0.25.9",
    "@x402/core": "workspace:^",
    "viem": "^2.39.3",
    "zod": "^3.24.2"
  },
  "devDependencies": {
    "tsup": "^8.4.0",
    "typescript": "^5.8.3",
    "vitest": "^3.0.5"
  },
  "exports": {
    ".": {
      "import": { "types": "./dist/esm/index.d.mts", "default": "./dist/esm/index.mjs" },
      "require": { "types": "./dist/cjs/index.d.ts", "default": "./dist/cjs/index.js" }
    }
  }
}
```

---

### Phase 2: Implement Core Types

#### 2.1 Network Constants (`src/constants.ts`)

Migrate from `packages/x402/src/types/shared/network.ts` and `packages/x402/src/shared/hyperliquid/index.ts`:

```typescript
import { toHex } from "viem";
import { arbitrum } from "viem/chains";

// Hyperliquid network identifiers (CAIP-2-like format for v2 consistency)
export const HYPERLIQUID_MAINNET = "hyperliquid:mainnet";
export const HYPERLIQUID_TESTNET = "hyperliquid:testnet";

export type HyperliquidNetwork = typeof HYPERLIQUID_MAINNET | typeof HYPERLIQUID_TESTNET;
export type HyperliquidChainName = "Mainnet" | "Testnet";

export const SupportedHyperliquidNetworks: HyperliquidNetwork[] = [
  HYPERLIQUID_TESTNET,
  HYPERLIQUID_MAINNET,
];

export const HyperliquidNetworkToChainName: Record<HyperliquidNetwork, HyperliquidChainName> = {
  [HYPERLIQUID_TESTNET]: "Testnet",
  [HYPERLIQUID_MAINNET]: "Mainnet",
};

// Default token configurations
export interface HyperliquidNetworkConfig {
  token: string;
  decimals: number;
  signatureChainId: `0x${string}`;
}

export const HyperliquidNetworkConfigs: Record<HyperliquidNetwork, HyperliquidNetworkConfig> = {
  [HYPERLIQUID_TESTNET]: {
    token: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
    decimals: 6,
    signatureChainId: toHex(arbitrum.id),
  },
  [HYPERLIQUID_MAINNET]: {
    token: "USDC:0xeb62eee3685fc4c43992febcd9e75443",
    decimals: 6,
    signatureChainId: toHex(arbitrum.id),
  },
};

// API endpoints
export function getExchangeBaseUrl(network: HyperliquidNetwork): string {
  return network === HYPERLIQUID_TESTNET
    ? "https://api.hyperliquid-testnet.xyz/exchange"
    : "https://api.hyperliquid.xyz/exchange";
}

// Helper to check if a network string is Hyperliquid
export function isHyperliquidNetwork(network: string): network is HyperliquidNetwork {
  return network.startsWith("hyperliquid:");
}
```

#### 2.2 Payload Types (`src/types.ts`)

Migrate from `packages/x402/src/types/verify/x402Specs.ts`:

```typescript
import { z } from "zod";

// Hyperliquid TokenId format: "SYMBOL:0x..."
export const HyperliquidTokenIdRegex = /^[A-Za-z0-9]+:0x[0-9a-fA-F]{32,40}$/;
const EvmSignatureRegex = /^0x[0-9a-fA-F]+$/;
const EvmAddressRegex = /^0x[0-9a-fA-F]{40}$/;

export const ExactHyperliquidPayloadSchema = z.object({
  action: z.record(z.any()),
  signature: z.union([
    z.string().regex(EvmSignatureRegex),
    z.object({
      r: z.string().regex(EvmSignatureRegex),
      s: z.string().regex(EvmSignatureRegex),
      v: z.number().int(),
    }),
  ]),
  nonce: z.number().int().positive(),
  user: z.string().regex(EvmAddressRegex),
});

export type ExactHyperliquidPayload = z.infer<typeof ExactHyperliquidPayloadSchema>;

// Hyperliquid-specific error reasons (extend core ErrorReasons)
export const HyperliquidErrorReasons = [
  "invalid_exact_hl_payload",
  "invalid_exact_hl_payload_signature",
  "invalid_exact_hl_payload_asset_mismatch",
  "invalid_exact_hl_payload_recipient_mismatch",
  "invalid_exact_hl_payload_amount_mismatch",
  "invalid_exact_hl_network",
  "hl_exchange_error",
  "hl_tx_not_found",
  "hl_tx_unconfirmed",
] as const;
```

#### 2.3 Signer Types (`src/signer.ts`)

```typescript
import type { WalletClient, LocalAccount } from "viem";
import type { signUserSignedAction } from "@nktkas/hyperliquid/signing";

type WalletWithAddress = {
  address?: string;
  account?: { address?: string };
};

/**
 * Client-side Hyperliquid signer for creating payment payloads.
 * Compatible with viem WalletClient, LocalAccount, or @nktkas/hyperliquid wallet types.
 */
export type ClientHyperliquidSigner = (
  | Parameters<typeof signUserSignedAction>[0]["wallet"]
  | LocalAccount
  | WalletClient
) & WalletWithAddress;

/**
 * Facilitator-side signer (minimal - HL settlement doesn't require server signing)
 */
export interface FacilitatorHyperliquidSigner {
  // Hyperliquid settlement submits client-signed payloads directly
  // No server-side signing required
}

export function toClientHyperliquidSigner(wallet: ClientHyperliquidSigner): ClientHyperliquidSigner {
  return wallet;
}
```

---

### Phase 3: Implement Scheme Classes

#### 3.1 Client Scheme (`src/exact/client/scheme.ts`)

Transform function-based `createPaymentHeader()` to class-based:

```typescript
import { PaymentPayload, PaymentRequirements, SchemeNetworkClient } from "@x402/core/types";
import { parser, SpotSendRequest, SpotSendTypes } from "@nktkas/hyperliquid/api/exchange";
import { signUserSignedAction } from "@nktkas/hyperliquid/signing";
import { toHex } from "viem";
import { arbitrum } from "viem/chains";
import { ClientHyperliquidSigner } from "../../signer";
import { ExactHyperliquidPayload } from "../../types";
import {
  getHyperliquidChainName,
  fetchHyperliquidTokenInfo,
} from "../../utils";

export class ExactHyperliquidScheme implements SchemeNetworkClient {
  readonly scheme = "exact";

  constructor(private readonly signer: ClientHyperliquidSigner) {}

  async createPaymentPayload(
    x402Version: number,
    paymentRequirements: PaymentRequirements,
  ): Promise<Pick<PaymentPayload, "x402Version" | "payload">> {
    const signerAddress = this.getSignerAddress();
    const decimals = await this.resolveDecimals(paymentRequirements);
    const nonce = Date.now();

    const request = parser(SpotSendRequest)({
      action: {
        type: "spotSend",
        signatureChainId: toHex(arbitrum.id),
        hyperliquidChain: getHyperliquidChainName(paymentRequirements.network),
        destination: paymentRequirements.payTo,
        token: await this.resolveTokenString(paymentRequirements),
        amount: this.formatDecimalAmount(paymentRequirements.amount, decimals),
        time: nonce,
      },
      nonce,
      signature: {
        r: "0x0000000000000000000000000000000000000000000000000000000000000000",
        s: "0x0000000000000000000000000000000000000000000000000000000000000000",
        v: 27,
      },
    });

    const signature = await signUserSignedAction({
      wallet: this.signer as Parameters<typeof signUserSignedAction>[0]["wallet"],
      action: request.action,
      types: SpotSendTypes,
    });

    const payload: ExactHyperliquidPayload = {
      action: request.action,
      signature,
      nonce,
      user: signerAddress,
    };

    return { x402Version, payload };
  }

  private getSignerAddress(): string {
    const address = this.signer.address ?? this.signer.account?.address;
    if (!address?.toLowerCase().startsWith("0x")) {
      throw new Error("Hyperliquid wallet missing address");
    }
    return address;
  }

  private formatDecimalAmount(amount: string, decimals?: number): string {
    if (typeof decimals !== "number" || decimals <= 0) return amount;
    const bigAmount = BigInt(amount);
    const divisor = 10n ** BigInt(decimals);
    const whole = bigAmount / divisor;
    const remainder = bigAmount % divisor;
    if (remainder === 0n) return whole.toString();
    const remainderStr = remainder.toString().padStart(decimals, "0").replace(/0+$/, "");
    return `${whole}.${remainderStr}`;
  }

  private async resolveDecimals(req: PaymentRequirements): Promise<number | undefined> {
    if (typeof req.extra?.decimals === "number") return req.extra.decimals;
    const tokenId = req.asset?.startsWith("0x") ? req.asset : undefined;
    if (!tokenId) return undefined;
    try {
      const info = await fetchHyperliquidTokenInfo(req.network, tokenId);
      return info.decimals;
    } catch { return undefined; }
  }

  private async resolveTokenString(req: PaymentRequirements): Promise<string> {
    if (req.asset.includes(":")) return req.asset;
    const symbol = typeof req.extra?.tokenSymbol === "string" ? req.extra.tokenSymbol : undefined;
    if (symbol) return `${symbol}:${req.asset}`;
    try {
      const info = await fetchHyperliquidTokenInfo(req.network, req.asset);
      if (info.symbol) return `${info.symbol}:${req.asset}`;
    } catch {}
    return `TOKEN:${req.asset}`;
  }
}
```

#### 3.2 Facilitator Scheme (`src/exact/facilitator/scheme.ts`)

Transform verify/settle functions to class:

```typescript
import {
  PaymentPayload,
  PaymentRequirements,
  SchemeNetworkFacilitator,
  SettleResponse,
  VerifyResponse,
} from "@x402/core/types";
import type { InfoClient } from "@nktkas/hyperliquid";
import { ExactHyperliquidPayload } from "../../types";
import {
  SupportedHyperliquidNetworks,
  getExchangeBaseUrl,
  createInfoClient,
  fetchTransactionDetails,
  fetchHyperliquidTokenInfo,
} from "../../utils";

export class ExactHyperliquidScheme implements SchemeNetworkFacilitator {
  readonly scheme = "exact";
  readonly caipFamily = "hyperliquid:*";

  getExtra(_: string): Record<string, unknown> | undefined {
    return undefined;
  }

  getSigners(_: string): string[] {
    // Hyperliquid uses client-submitted transactions; no facilitator signer needed
    return [];
  }

  async verify(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
  ): Promise<VerifyResponse> {
    const exactPayload = payload.payload as ExactHyperliquidPayload;

    // Validate network
    if (!SupportedHyperliquidNetworks.includes(requirements.network as any)) {
      return { isValid: false, invalidReason: "invalid_exact_hl_network" };
    }

    // Validate payload structure
    const action = exactPayload.action as Record<string, unknown>;
    if (!action || typeof action !== "object") {
      return { isValid: false, invalidReason: "invalid_exact_hl_payload" };
    }

    const destination = action.destination as string | undefined;
    const token = action.token as string | undefined;
    const amount = action.amount as string | undefined;

    if (!destination || !token || !amount) {
      return { isValid: false, invalidReason: "invalid_exact_hl_payload" };
    }

    // Validate recipient
    if (destination.toLowerCase() !== requirements.payTo.toLowerCase()) {
      return { isValid: false, invalidReason: "invalid_exact_hl_payload_recipient_mismatch" };
    }

    // Validate asset
    if (token !== requirements.asset) {
      return { isValid: false, invalidReason: "invalid_exact_hl_payload_asset_mismatch" };
    }

    // Validate amount
    const decimals = await this.resolveDecimals(requirements);
    if (!this.validateAmount(amount, requirements.amount, decimals)) {
      return { isValid: false, invalidReason: "invalid_exact_hl_payload_amount_mismatch" };
    }

    // Validate TTL
    const actionTime = action.time as number | undefined;
    if (!this.validateTtl(actionTime, requirements.maxTimeoutSeconds)) {
      return { isValid: false, invalidReason: "payment_expired" };
    }

    return { isValid: true, payer: exactPayload.user };
  }

  async settle(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
  ): Promise<SettleResponse> {
    const exactPayload = payload.payload as ExactHyperliquidPayload;
    const payer = exactPayload.user;

    // Re-verify
    const verification = await this.verify(payload, requirements);
    if (!verification.isValid) {
      return {
        success: false,
        errorReason: verification.invalidReason,
        transaction: "",
        network: requirements.network,
        payer,
      };
    }

    const endpoint = getExchangeBaseUrl(requirements.network as any);
    const infoClient = createInfoClient(requirements.network as any);

    try {
      // Submit to exchange
      const exchangeResponse = await this.submitToExchange(endpoint, exactPayload);
      const exchangeTxHash = exchangeResponse?.response?.txHash ?? exchangeResponse?.hash;

      // Confirm transaction
      const matchedHash = payer
        ? await this.findMatchingTransaction(infoClient, payer, exactPayload, requirements)
        : undefined;

      const txHash = matchedHash ?? exchangeTxHash;

      if (!txHash || !/^0x[0-9a-fA-F]{64}$/.test(txHash)) {
        return {
          success: false,
          errorReason: "hl_tx_not_found",
          transaction: txHash ?? "",
          network: requirements.network,
          payer,
        };
      }

      // Confirm on-chain
      const confirmed = await this.confirmTransaction(infoClient, txHash);
      if (!confirmed) {
        return {
          success: false,
          errorReason: "hl_tx_unconfirmed",
          transaction: txHash,
          network: requirements.network,
          payer,
        };
      }

      return {
        success: true,
        transaction: txHash,
        network: requirements.network,
        payer,
      };
    } catch (error) {
      console.error("Hyperliquid settle error:", error);
      return {
        success: false,
        errorReason: "hl_exchange_error",
        transaction: "",
        network: requirements.network,
        payer,
      };
    }
  }

  // Helper methods (migrated from peezy.tech)
  private async submitToExchange(endpoint: string, payload: ExactHyperliquidPayload) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: payload.action,
        signature: payload.signature,
        nonce: payload.nonce,
      }),
    });
    if (!response.ok) throw new Error("hyperliquid_exchange_failed");
    const body = await response.json();
    if (body?.status !== "ok") throw new Error("hyperliquid_exchange_failed");
    return body;
  }

  private async confirmTransaction(client: InfoClient, hash: string): Promise<boolean> {
    for (let i = 0; i < 3; i++) {
      try {
        await fetchTransactionDetails(client, hash as `0x${string}`);
        return true;
      } catch {}
      await new Promise(r => setTimeout(r, 250));
    }
    return false;
  }

  private async findMatchingTransaction(
    client: InfoClient,
    payer: string,
    payload: ExactHyperliquidPayload,
    requirements: PaymentRequirements,
  ): Promise<string | undefined> {
    // Implementation from peezy.tech settle.ts
    // ... (full implementation omitted for brevity)
    return undefined;
  }

  private async resolveDecimals(req: PaymentRequirements): Promise<number | undefined> {
    if (typeof req.extra?.decimals === "number") return req.extra.decimals;
    const tokenId = this.extractTokenId(req.asset);
    if (!tokenId) return undefined;
    try {
      const info = await fetchHyperliquidTokenInfo(req.network, tokenId);
      return info.decimals;
    } catch { return undefined; }
  }

  private extractTokenId(asset: string): string | undefined {
    if (!asset) return undefined;
    const parts = asset.split(":");
    return parts.length === 2 ? parts[1] : parts[0]?.startsWith("0x") ? parts[0] : undefined;
  }

  private validateAmount(payloadAmount: string, requiredAmount: string, decimals?: number): boolean {
    if (decimals == null || decimals < 0) {
      return Number(payloadAmount) >= Number(requiredAmount);
    }
    try {
      const payloadAtomic = this.decimalToAtomic(payloadAmount, decimals);
      return payloadAtomic >= BigInt(requiredAmount);
    } catch { return false; }
  }

  private decimalToAtomic(value: string, decimals: number): bigint {
    const [whole, fraction = ""] = value.trim().split(".");
    const normalizedFraction = fraction.padEnd(decimals, "0").slice(0, decimals);
    return BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt(normalizedFraction || "0");
  }

  private validateTtl(actionTime: unknown, maxTimeoutSeconds: number): boolean {
    if (typeof actionTime !== "number") return false;
    return Date.now() <= actionTime + maxTimeoutSeconds * 1000;
  }
}
```

#### 3.3 Server Scheme (`src/exact/server/scheme.ts`)

```typescript
import {
  PaymentRequirements,
  SchemeNetworkServer,
  Price,
  AssetAmount,
  Network,
} from "@x402/core/types";
import { HyperliquidNetworkConfigs, HyperliquidNetwork } from "../../constants";

export class ExactHyperliquidScheme implements SchemeNetworkServer {
  readonly scheme = "exact";

  async parsePrice(price: Price, network: Network): Promise<AssetAmount> {
    const config = HyperliquidNetworkConfigs[network as HyperliquidNetwork];
    if (!config) throw new Error(`Unsupported Hyperliquid network: ${network}`);

    // Handle string price (e.g., "$1.00", "1.00")
    if (typeof price === "string") {
      const numericValue = parseFloat(price.replace(/[$,]/g, ""));
      const atomicAmount = Math.round(numericValue * 10 ** config.decimals);
      return {
        amount: atomicAmount.toString(),
        asset: config.token,
        extra: { decimals: config.decimals, tokenSymbol: "USDC" },
      };
    }

    // Handle number price
    if (typeof price === "number") {
      const atomicAmount = Math.round(price * 10 ** config.decimals);
      return {
        amount: atomicAmount.toString(),
        asset: config.token,
        extra: { decimals: config.decimals, tokenSymbol: "USDC" },
      };
    }

    // Handle AssetAmount object
    return price;
  }

  async enhancePaymentRequirements(
    requirements: PaymentRequirements,
    supportedKind: { x402Version: number; scheme: string; network: Network; extra?: Record<string, unknown> },
    _facilitatorExtensions: string[],
  ): Promise<PaymentRequirements> {
    const config = HyperliquidNetworkConfigs[requirements.network as HyperliquidNetwork];

    return {
      ...requirements,
      extra: {
        ...requirements.extra,
        ...supportedKind.extra,
        decimals: config?.decimals ?? requirements.extra?.decimals,
        signatureChainId: config?.signatureChainId,
      },
    };
  }
}
```

#### 3.4 Registration Helpers

**`src/exact/facilitator/register.ts`:**

```typescript
import { x402Facilitator } from "@x402/core/facilitator";
import { ExactHyperliquidScheme } from "./scheme";
import { HyperliquidNetwork, SupportedHyperliquidNetworks } from "../../constants";

export interface HyperliquidFacilitatorConfig {
  networks?: HyperliquidNetwork[];
}

export function registerExactHyperliquidScheme(
  facilitator: x402Facilitator,
  config: HyperliquidFacilitatorConfig = {},
): x402Facilitator {
  const networks = config.networks ?? SupportedHyperliquidNetworks;
  const scheme = new ExactHyperliquidScheme();

  for (const network of networks) {
    facilitator.register(network, scheme);
  }

  return facilitator;
}
```

**`src/exact/server/register.ts`:**

```typescript
import { x402ResourceServer } from "@x402/core/server";
import { ExactHyperliquidScheme } from "./scheme";
import { HyperliquidNetwork, SupportedHyperliquidNetworks } from "../../constants";

export interface HyperliquidServerConfig {
  networks?: HyperliquidNetwork[];
}

export function registerExactHyperliquidScheme(
  server: x402ResourceServer,
  config: HyperliquidServerConfig = {},
): x402ResourceServer {
  const networks = config.networks ?? SupportedHyperliquidNetworks;
  const scheme = new ExactHyperliquidScheme();

  for (const network of networks) {
    server.register(network, scheme);
  }

  return server;
}
```

---

### Phase 4: Migrate Utilities

#### 4.1 Shared Utilities (`src/utils.ts`)

Migrate from `packages/x402/src/shared/hyperliquid/index.ts`:

```typescript
import * as hl from "@nktkas/hyperliquid";
import type { TokenDetailsResponse, TxDetailsResponse } from "@nktkas/hyperliquid/api/info";
import {
  HyperliquidNetwork,
  HyperliquidChainName,
  HyperliquidNetworkToChainName,
  SupportedHyperliquidNetworks,
  HYPERLIQUID_TESTNET,
} from "./constants";

export function assertHyperliquidNetwork(
  network: string,
): asserts network is HyperliquidNetwork {
  if (!network.startsWith("hyperliquid:") || !SupportedHyperliquidNetworks.includes(network as HyperliquidNetwork)) {
    throw new Error(`Unsupported Hyperliquid network: ${network}`);
  }
}

export function getHyperliquidChainName(network: string): HyperliquidChainName {
  assertHyperliquidNetwork(network);
  return HyperliquidNetworkToChainName[network];
}

export function createInfoClient(
  network: string,
  options?: ConstructorParameters<typeof hl.HttpTransport>[0],
): hl.InfoClient {
  assertHyperliquidNetwork(network);
  const transport = new hl.HttpTransport({
    ...options,
    isTestnet: network === HYPERLIQUID_TESTNET,
  });
  return new hl.InfoClient({ transport });
}

export async function fetchTransactionDetails(
  client: hl.InfoClient,
  hash: TxDetailsResponse["tx"]["hash"],
): Promise<TxDetailsResponse["tx"]> {
  const response = await client.txDetails({ hash });
  return response.tx;
}

export interface HyperliquidTokenInfo {
  decimals: number;
  symbol?: string;
  name?: string;
  tokenId?: string;
}

const tokenInfoCache = new Map<string, HyperliquidTokenInfo>();

export async function fetchHyperliquidTokenInfo(
  network: string,
  tokenId: string,
): Promise<HyperliquidTokenInfo> {
  assertHyperliquidNetwork(network);
  const cacheKey = `${network}:${tokenId.toLowerCase()}`;

  const cached = tokenInfoCache.get(cacheKey);
  if (cached) return cached;

  const client = createInfoClient(network);
  const response: TokenDetailsResponse = await client.tokenDetails({ tokenId });

  const info: HyperliquidTokenInfo = {
    decimals: response.weiDecimals,
    symbol: response.name,
    name: response.name,
    tokenId,
  };

  tokenInfoCache.set(cacheKey, info);
  return info;
}

// Re-export from constants for convenience
export * from "./constants";
```

---

### Phase 5: Paywall Integration

#### 5.1 Create Hyperliquid Paywall Handler

Create `packages/http/paywall/src/hyperliquid/`:

**`packages/http/paywall/src/hyperliquid/index.ts`:**

```typescript
import type {
  PaywallNetworkHandler,
  PaymentRequirements,
  PaymentRequired,
  PaywallConfig,
} from "../types";
import { getHyperliquidPaywallHtml } from "./paywall";

export const hyperliquidPaywall: PaywallNetworkHandler = {
  supports(requirement: PaymentRequirements): boolean {
    return requirement.network.startsWith("hyperliquid:");
  },

  generateHtml(
    requirement: PaymentRequirements,
    paymentRequired: PaymentRequired,
    config: PaywallConfig,
  ): string {
    const decimals = typeof requirement.extra?.decimals === "number"
      ? requirement.extra.decimals
      : 6;

    const amount = requirement.amount
      ? parseFloat(requirement.amount) / (10 ** decimals)
      : requirement.maxAmountRequired
        ? parseFloat(requirement.maxAmountRequired) / (10 ** decimals)
        : 0;

    return getHyperliquidPaywallHtml({
      amount,
      paymentRequired,
      currentUrl: paymentRequired.resource?.url || config.currentUrl || "",
      testnet: config.testnet ?? requirement.network === "hyperliquid:testnet",
      appName: config.appName,
      appLogo: config.appLogo,
    });
  },
};
```

**`packages/http/paywall/src/hyperliquid/paywall.tsx`:**

Migrate and adapt `packages/x402/src/paywall/src/HyperliquidPaywall.tsx` to generate static HTML like EVM/SVM paywalls do.

#### 5.2 Update Paywall Package Exports

**`packages/http/paywall/src/index.ts`:**

```typescript
export * from "./builder";
export * from "./types";
export { evmPaywall } from "./evm";
export { svmPaywall } from "./svm";
export { hyperliquidPaywall } from "./hyperliquid";
```

#### 5.3 Update Paywall Package Dependencies

Add to `packages/http/paywall/package.json`:

```json
{
  "dependencies": {
    "@x402/hyperliquid": "workspace:^"
  }
}
```

---

### Phase 6: Update Core Types

#### 6.1 Extend Error Reasons

Add Hyperliquid-specific errors to `packages/core/src/types/facilitator.ts`:

```typescript
export const ErrorReasons = [
  // ... existing reasons ...
  "invalid_exact_hl_payload",
  "invalid_exact_hl_payload_signature",
  "invalid_exact_hl_payload_asset_mismatch",
  "invalid_exact_hl_payload_recipient_mismatch",
  "invalid_exact_hl_payload_amount_mismatch",
  "invalid_exact_hl_network",
  "hl_exchange_error",
  "hl_tx_not_found",
  "hl_tx_unconfirmed",
] as const;
```

---

### Phase 7: Update Workspace Configuration

#### 7.1 Add to pnpm-workspace.yaml

```yaml
packages:
  - "packages/*"
  - "packages/http/*"
  - "packages/mechanisms/*"  # Already includes evm, svm - will auto-include hyperliquid
  - "packages/legacy/*"
  - "site"
```

#### 7.2 Add to turbo.json Build Pipeline

The existing turbo configuration should auto-detect the new package.

---

### Phase 8: Testing

#### 8.1 Unit Tests

Migrate tests from peezy.tech:
- `client.test.ts` -> Test `ExactHyperliquidScheme.createPaymentPayload()`
- `verify.test.ts` -> Test `ExactHyperliquidScheme.verify()`
- `settle.test.ts` -> Test `ExactHyperliquidScheme.settle()`

#### 8.2 Integration Tests

Create integration tests that verify:
1. Client -> Facilitator flow
2. Server registration and price parsing
3. Paywall HTML generation

---

## Migration Checklist

### Pre-Migration

- [ ] Create branch from main for migration work
- [ ] Review existing peezy.tech test coverage

### Phase 1: Package Setup

- [ ] Create `packages/mechanisms/hyperliquid/` directory structure
- [ ] Create `package.json` with dependencies
- [ ] Create `tsconfig.json` extending workspace base
- [ ] Create `tsup.config.ts` matching EVM/SVM patterns

### Phase 2: Types

- [ ] Migrate network constants from peezy.tech (update to CAIP-2-like format: `hyperliquid:mainnet`, `hyperliquid:testnet`)
- [ ] Migrate payload schemas from peezy.tech
- [ ] Create signer type definitions
- [ ] Add Hyperliquid error reasons to core

### Phase 3: Scheme Implementation

- [ ] Implement `ExactHyperliquidScheme` client class (implements `SchemeNetworkClient`)
- [ ] Implement `ExactHyperliquidScheme` facilitator class (implements `SchemeNetworkFacilitator`)
- [ ] Implement `ExactHyperliquidScheme` server class (implements `SchemeNetworkServer`)
- [ ] Create registration helper functions (`registerExactHyperliquidScheme`)
- [ ] Note: No V1 compatibility layer needed - Hyperliquid is v2-only

### Phase 4: Utilities

- [ ] Migrate shared utilities (InfoClient, token lookup, etc.)
- [ ] Implement caching for token info

### Phase 5: Paywall

- [ ] Create hyperliquid paywall handler (use existing v2 build infrastructure)
- [ ] Migrate HyperliquidPaywall.tsx (adapt to HTML generation pattern matching EVM/SVM)
- [ ] Update paywall package exports to include `hyperliquidPaywall`
- [ ] Add @x402/hyperliquid dependency to paywall package

### Phase 6: Testing

- [ ] Migrate and adapt unit tests
- [ ] Add integration tests
- [ ] Verify all tests pass

### Phase 7: Documentation

- [ ] Update main README with Hyperliquid usage
- [ ] Add JSDoc comments to public APIs
- [ ] Create migration notes if needed

### Post-Migration

- [ ] Run full test suite
- [ ] Build all packages
- [ ] Test with example applications

---

## Key Differences Summary

| Feature | peezy.tech Pattern | v2 Pattern |
|---------|-------------------|------------|
| Verify/Settle | `export async function verify(client, payload, req)` | `class ExactHyperliquidScheme { async verify(payload, req) }` |
| Client | `export async function createPaymentHeader(wallet, version, req)` | `class ExactHyperliquidScheme { async createPaymentPayload(version, req) }` |
| Network ID | `"hyperliquid"`, `"hyperliquid-testnet"` | `"hyperliquid:mainnet"`, `"hyperliquid:testnet"` (CAIP-2-like) |
| CAIP Family | N/A | `"hyperliquid:*"` |
| Registration | Implicit in facilitator router switch | `facilitator.register(network, scheme)` |
| Paywall | React component in monolith | Handler in separate `@x402/paywall` package |
| V1 Compat | N/A | Not needed (v2-only) |

---

## Dependencies Required

```json
{
  "@nktkas/hyperliquid": "^0.25.9",
  "@x402/core": "workspace:^",
  "viem": "^2.39.3",
  "zod": "^3.24.2"
}
```

---

## Implementation Decisions

1. **CAIP-2 Compliance**: Use CAIP-2-like format for consistency with v2 patterns:
   - `"hyperliquid:mainnet"` (instead of `"hyperliquid"`)
   - `"hyperliquid:testnet"` (instead of `"hyperliquid-testnet"`)

2. **V1 Compatibility**: Hyperliquid is **v2-only**. No `registerV1()` compatibility layer needed.

3. **Paywall Build System**: Make the paywall compatible with Hyperliquid out of the box using the existing v2 paywall build infrastructure. No custom build script required.

4. **Token Lookup Caching**: Simple in-memory caching is sufficient. No TTL/invalidation needed at this time.

---

## Estimated Effort

| Phase | Complexity | Notes |
|-------|------------|-------|
| Phase 1 (Package Setup) | Low | Mostly boilerplate |
| Phase 2 (Types) | Low | Direct migration |
| Phase 3 (Schemes) | Medium | Refactoring function -> class |
| Phase 4 (Utilities) | Low | Direct migration |
| Phase 5 (Paywall) | Medium | Requires HTML generation adaptation |
| Phase 6 (Core Updates) | Low | Small additions |
| Phase 7 (Testing) | Medium | Test adaptation |

Total: ~2-3 days of focused implementation work.
