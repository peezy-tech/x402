import {
  PaymentPayload,
  PaymentRequirements,
  SchemeNetworkFacilitator,
  SettleResponse,
  VerifyResponse,
} from "@x402/core/types";
import type { InfoClient } from "@nktkas/hyperliquid";
import { ExactHyperliquidPayload, ExactHyperliquidPayloadSchema } from "../../types";
import {
  HYPERLIQUID_WILDCARD_CAIP2,
  SupportedHyperliquidNetworks,
  getExchangeBaseUrl,
  createInfoClient,
  fetchTransactionDetails,
  fetchHyperliquidTokenInfo,
} from "../../utils";

export class ExactHyperliquidScheme implements SchemeNetworkFacilitator {
  readonly scheme = "exact";
  readonly caipFamily = HYPERLIQUID_WILDCARD_CAIP2;

  getExtra(_: string): Record<string, unknown> | undefined {
    return undefined;
  }

  getSigners(_: string): string[] {
    return [];
  }

  async verify(
    payload: PaymentPayload,
    requirements: PaymentRequirements,
  ): Promise<VerifyResponse> {
    if (payload.x402Version !== 2) {
      return { isValid: false, invalidReason: "invalid_x402_version" };
    }
    if (payload.accepted?.scheme !== "exact" || requirements.scheme !== "exact") {
      return { isValid: false, invalidReason: "unsupported_scheme" };
    }
    if (payload.accepted?.network !== requirements.network) {
      return { isValid: false, invalidReason: "network_mismatch" };
    }
    if (!SupportedHyperliquidNetworks.includes(requirements.network as any)) {
      return { isValid: false, invalidReason: "invalid_exact_hl_network" };
    }

    const parsed = ExactHyperliquidPayloadSchema.safeParse(payload.payload);
    if (!parsed.success) {
      return { isValid: false, invalidReason: "invalid_exact_hl_payload" };
    }
    const exactPayload = parsed.data;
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

    if (destination.toLowerCase() !== requirements.payTo.toLowerCase()) {
      return { isValid: false, invalidReason: "invalid_exact_hl_payload_recipient_mismatch" };
    }

    if (!this.tokenMatchesRequirements(token, requirements.asset)) {
      return { isValid: false, invalidReason: "invalid_exact_hl_payload_asset_mismatch" };
    }

    const decimals = await this.resolveDecimals(requirements);
    if (!this.validateAmount(amount, requirements.amount, decimals)) {
      return { isValid: false, invalidReason: "invalid_exact_hl_payload_amount_mismatch" };
    }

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
      const exchangeResponse = await this.submitToExchange(endpoint, exactPayload);
      const exchangeTxHash = exchangeResponse?.response?.txHash ?? exchangeResponse?.hash;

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
    const body = await response.json() as { status: string; response?: { txHash?: string }; hash?: string };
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
    _client: InfoClient,
    _payer: string,
    _payload: ExactHyperliquidPayload,
    _requirements: PaymentRequirements,
  ): Promise<string | undefined> {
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

  private tokenMatchesRequirements(payloadToken: string, requiredAsset: string): boolean {
    if (payloadToken === requiredAsset) return true;
    const payloadTokenId = this.extractTokenId(payloadToken)?.toLowerCase();
    const requiredTokenId = this.extractTokenId(requiredAsset)?.toLowerCase();
    return Boolean(payloadTokenId && requiredTokenId && payloadTokenId === requiredTokenId);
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
