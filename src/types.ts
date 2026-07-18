import type { RoutePaymentOption } from "@injectivelabs/x402/middleware";

/** Network to run the paywall / bridge against. */
export type SdkNetwork = "mainnet" | "testnet";

/**
 * A single tunable price point for a paywalled endpoint.
 * Mirrors `@injectivelabs/x402`'s RoutePaymentOption but lets callers pass
 * a human-readable USDC amount instead of the smallest-unit string.
 */
export interface PriceConfig {
  /** Human-readable USDC amount, e.g. "0.01" for one cent. */
  usdc: string;
  /** Address that receives payment. Defaults to the facilitator wallet. */
  payTo?: `0x${string}`;
  /** Max seconds the client has to complete payment. Default: 60. */
  maxTimeoutSeconds?: number;
}

export interface PaywallConfig {
  /** Human-readable description shown in 402 responses / paywall UIs. */
  description: string;
  /** Price for this route. */
  price: PriceConfig;
  /** "mainnet" | "testnet". Default: "testnet" (safer default for hackathon use). */
  network?: SdkNetwork;
  /** MIME type of the response, for paywall UIs. */
  mimeType?: string;
  /**
   * Local facilitator private key (0x-prefixed). Required unless
   * `facilitatorUrl` is supplied instead.
   */
  facilitatorPrivateKey?: `0x${string}`;
  /** Remote facilitator URL, as an alternative to a local private key. */
  facilitatorUrl?: string;
  /** verify -> settle -> handler, or verify -> handler -> settle-on-2xx. */
  settlementPolicy?: "before" | "after-success";
}

export interface BridgeConfig {
  /** Wallet client + account performing the burn (source chain signer). */
  walletClient: unknown;
  /** Source chain id (see @injectivelabs/cctp-bridge SUPPORTED_CHAINS). */
  srcChainId: number;
  /** Destination chain id. Defaults to Injective EVM (1776 mainnet / 1439 testnet). */
  destChainId?: number;
  /** Amount of USDC to bridge, human-readable (e.g. "5.00"). */
  amount: string;
  /** Destination address to receive USDC on Injective. */
  destinationAddress: `0x${string}`;
  /** "fast" (Circle CCTP V2 fast finality) or "slow" (standard finality, no fee). */
  transferSpeed?: "fast" | "slow";
  network?: SdkNetwork;
}

export interface BridgeResult {
  sessionId: string;
  isComplete: boolean;
  hasError: boolean;
  error: string | null;
}

/** Internal helper: converts a human USDC amount string to 6-decimal atomic units. */
export function usdcToAtomic(amount: string): string {
  const [whole, frac = ""] = amount.split(".");
  const paddedFrac = (frac + "000000").slice(0, 6);
  const atomic = BigInt(whole || "0") * 1_000_000n + BigInt(paddedFrac || "0");
  return atomic.toString();
}

export type { RoutePaymentOption };
