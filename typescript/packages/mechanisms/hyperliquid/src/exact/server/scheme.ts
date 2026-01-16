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

    if (typeof price === "string") {
      const numericValue = parseFloat(price.replace(/[$,]/g, ""));
      const atomicAmount = Math.round(numericValue * 10 ** config.decimals);
      return {
        amount: atomicAmount.toString(),
        asset: config.token,
        extra: { decimals: config.decimals, tokenSymbol: "USDC" },
      };
    }

    if (typeof price === "number") {
      const atomicAmount = Math.round(price * 10 ** config.decimals);
      return {
        amount: atomicAmount.toString(),
        asset: config.token,
        extra: { decimals: config.decimals, tokenSymbol: "USDC" },
      };
    }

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
