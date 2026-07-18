import type { RequestHandler } from "express";
import {
  injectivePaymentMiddleware,
  type RouteMap,
} from "@injectivelabs/x402/middleware";
import {
  INJECTIVE_MAINNET_CAIP2,
  INJECTIVE_TESTNET_CAIP2,
  getToken,
} from "@injectivelabs/x402/networks";
import type { PaywallConfig } from "./types.js";
import { usdcToAtomic } from "./types.js";

/**
 * paywall() — gate one or more Express routes behind x402 micropayments
 * settled in USDC on Injective EVM.
 *
 * One call replaces manually wiring `injectivePaymentMiddleware` with
 * CAIP-2 network ids, USDC token addresses, and atomic-unit conversion.
 *
 * @example
 * ```ts
 * app.use(paywall({
 *   "GET /api/prediction/:matchId": {
 *     description: "AI-generated match outcome prediction",
 *     price: { usdc: "0.01" },
 *   },
 * }, { facilitatorPrivateKey: process.env.FACILITATOR_KEY as `0x${string}` }));
 * ```
 */
export function paywall(
  routes: Record<string, PaywallConfig>,
  defaults: {
    facilitatorPrivateKey?: `0x${string}`;
    facilitatorUrl?: string;
    network?: "mainnet" | "testnet";
    settlementPolicy?: "before" | "after-success";
  } = {},
): RequestHandler {
  const network = defaults.network ?? "testnet";
  const caip2 = network === "mainnet" ? INJECTIVE_MAINNET_CAIP2 : INJECTIVE_TESTNET_CAIP2;
  const usdc = getToken(caip2, "USDC");

  if (!usdc) {
    throw new Error(
      `paywall(): no USDC token registered for network "${network}" (${caip2}). ` +
        `Register one with registerToken() from @injectivelabs/x402/networks before calling paywall().`,
    );
  }

  const routeMap: RouteMap = {};
  for (const [pattern, cfg] of Object.entries(routes)) {
    routeMap[pattern] = {
      description: cfg.description,
      mimeType: cfg.mimeType,
      accepts: [
        {
          network: caip2,
          asset: usdc.address as `0x${string}`,
          amount: usdcToAtomic(cfg.price.usdc),
          payTo: cfg.price.payTo,
          maxTimeoutSeconds: cfg.price.maxTimeoutSeconds,
        },
      ],
    };
  }

  const facilitatorKey =
    Object.values(routes).find((r) => r.facilitatorPrivateKey)?.facilitatorPrivateKey ??
    defaults.facilitatorPrivateKey;
  const facilitatorUrl =
    Object.values(routes).find((r) => r.facilitatorUrl)?.facilitatorUrl ?? defaults.facilitatorUrl;

  if (!facilitatorKey && !facilitatorUrl) {
    throw new Error(
      "paywall(): supply either `facilitatorPrivateKey` (local settlement) or `facilitatorUrl` " +
        "(remote facilitator) in the route config or as a default.",
    );
  }

  return injectivePaymentMiddleware(routeMap, {
    facilitator: facilitatorKey ? { privateKey: facilitatorKey } : undefined,
    facilitatorUrl,
    settlementPolicy:
      Object.values(routes).find((r) => r.settlementPolicy)?.settlementPolicy ??
      defaults.settlementPolicy ??
      "after-success",
  });
}
