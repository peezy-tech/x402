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
    const decimals =
      typeof requirement.extra?.decimals === "number" ? requirement.extra.decimals : 6;

    const amount = requirement.amount
      ? parseFloat(requirement.amount) / 10 ** decimals
      : requirement.maxAmountRequired
        ? parseFloat(requirement.maxAmountRequired) / 10 ** decimals
        : 0;

    return getHyperliquidPaywallHtml({
      amount,
      paymentRequired,
      testnet: config.testnet ?? requirement.network === "hyperliquid:testnet",
      appName: config.appName,
      appLogo: config.appLogo,
    });
  },
};
