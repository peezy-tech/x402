# Exact Payment Scheme for Hyperliquid Core L1 (`exact`)

This document specifies the `exact` payment scheme for x402 payments settled with Hyperliquid Core L1 spot transfers.

## Scheme Name

`exact`

## Network Identifiers

Hyperliquid support uses CAIP-2-style identifiers with the `hyperliquid` namespace:

- `hyperliquid:mainnet`
- `hyperliquid:testnet`

## Protocol Flow

1. The client requests a protected resource.
2. The resource server returns `PaymentRequired` with an `accepts` entry for `scheme: "exact"` and a Hyperliquid network.
3. The client creates a Hyperliquid `spotSend` action for the required token, destination, and amount.
4. The client signs the action with the payer's Hyperliquid wallet using Hyperliquid's user-signed action format.
5. The client sends a `PaymentPayload` containing the signed action.
6. The resource server forwards the payload and requirements to the facilitator `/verify` endpoint.
7. The facilitator validates the payload shape, network, recipient, asset, amount, and timeout.
8. The resource server forwards a verified payload to `/settle`.
9. The facilitator submits the signed action to the Hyperliquid exchange endpoint.
10. Because `spotSend` returns Hyperliquid's generic success response, the facilitator looks up the payer's non-funding ledger updates and returns the matching `spotTransfer` transaction hash.

## `PaymentRequirements` for `exact`

Hyperliquid `PaymentRequirements` use atomic token units in `amount` and a Hyperliquid token string in `asset`.

```json
{
  "scheme": "exact",
  "network": "hyperliquid:testnet",
  "amount": "1000000",
  "asset": "USDC:0xeb62eee3685fc4c43992febcd9e75443",
  "payTo": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
  "maxTimeoutSeconds": 300,
  "extra": {
    "decimals": 6,
    "tokenSymbol": "USDC",
    "signatureChainId": "0xa4b1"
  }
}
```

- `asset`: Hyperliquid token identifier. The canonical form is `<symbol>:<tokenId>`.
- `amount`: Atomic units for the selected token.
- `extra.decimals`: Token decimal precision used to convert atomic amounts into Hyperliquid decimal transfer amounts.
- `extra.tokenSymbol`: Optional token symbol used when the asset is supplied as a bare token ID.
- `extra.signatureChainId`: EIP-712 signature chain ID used by Hyperliquid's user-signed action.

## PaymentPayload `payload` Field

The `payload` field contains the Hyperliquid action, signature, nonce, and payer address:

```json
{
  "action": {
    "type": "spotSend",
    "signatureChainId": "0xa4b1",
    "hyperliquidChain": "Testnet",
    "destination": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
    "token": "USDC:0xeb62eee3685fc4c43992febcd9e75443",
    "amount": "1",
    "time": 1760000000000
  },
  "signature": {
    "r": "0x...",
    "s": "0x...",
    "v": 27
  },
  "nonce": 1760000000000,
  "user": "0x1234567890123456789012345678901234567890"
}
```

## Facilitator Verification Rules

A facilitator verifying an `exact` Hyperliquid payment MUST enforce:

1. `x402Version` is `2`.
2. `scheme` is `exact`.
3. `PaymentPayload.accepted.network` matches `PaymentRequirements.network`.
4. The network is one of the supported Hyperliquid identifiers.
5. The payload contains a `spotSend` action, a signature, a positive nonce, and an EVM-format payer address.
6. `action.destination` matches `PaymentRequirements.payTo`, case-insensitively.
7. `action.token` matches `PaymentRequirements.asset`, either by full token string or matching token ID.
8. `action.amount`, converted using the token decimals, is greater than or equal to `PaymentRequirements.amount`.
9. `action.time` is still within `PaymentRequirements.maxTimeoutSeconds`.

## SettlementResponse

The `SettlementResponse` for a settled Hyperliquid payment is:

```json
{
  "success": true,
  "transaction": "0x...",
  "network": "hyperliquid:testnet",
  "payer": "0x1234567890123456789012345678901234567890"
}
```

## Duplicate Settlement Mitigation

Facilitators SHOULD treat the signed action nonce and payer address as a short-lived idempotency key while settlement is in progress and briefly after success. This avoids submitting the same signed action more than once when the same payload is received concurrently or retried immediately after settlement.
