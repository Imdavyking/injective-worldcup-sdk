import {
  CctpBridge,
  BridgeOrchestrator,
  MemoryStorageRepository,
  CCTP_DOMAINS,
  getChainById,
  isChainSupported,
} from "@injectivelabs/cctp-bridge";
import type { BridgeConfig, BridgeResult } from "./types.js";

// Injective EVM chain ids from @injectivelabs/cctp-bridge's SUPPORTED_CHAINS.
const INJECTIVE_EVM_MAINNET_CHAIN_ID = 1776;
const INJECTIVE_EVM_TESTNET_CHAIN_ID = 1439;

/**
 * bridgeAndSettle() — move native USDC from any CCTP-supported chain onto
 * Injective EVM via Circle's Cross-Chain Transfer Protocol, and wait for it
 * to land.
 *
 * Wraps `CctpBridge` + `BridgeOrchestrator` from `@injectivelabs/cctp-bridge`
 * so callers don't need to hand-roll domain ids, session storage, or the
 * burn → attest → mint state machine.
 *
 * Uses `MemoryStorageRepository` for session persistence by default — swap
 * in a durable `StorageRepository` implementation for production use where
 * a session must survive a process restart mid-bridge.
 *
 * @example
 * ```ts
 * const result = await bridgeAndSettle({
 *   walletClient,              // viem WalletClient with an account attached
 *   srcChainId: 8453,          // e.g. Base
 *   amount: "5.00",            // 5 USDC
 *   destinationAddress: "0xFanWallet...",
 *   network: "testnet",
 * });
 * ```
 */
export async function bridgeAndSettle(config: BridgeConfig): Promise<BridgeResult> {
  const network = config.network ?? "testnet";
  const destChainId =
    config.destChainId ??
    (network === "mainnet" ? INJECTIVE_EVM_MAINNET_CHAIN_ID : INJECTIVE_EVM_TESTNET_CHAIN_ID);

  if (CCTP_DOMAINS.INJECTIVE === undefined) {
    throw new Error(
      "bridgeAndSettle(): @injectivelabs/cctp-bridge does not expose an INJECTIVE CCTP domain " +
        "in this version. Check CCTP_DOMAINS from the installed package version before proceeding.",
    );
  }
  if (!isChainSupported(config.srcChainId)) {
    throw new Error(
      `bridgeAndSettle(): source chain id ${config.srcChainId} is not in @injectivelabs/cctp-bridge's ` +
        `SUPPORTED_CHAINS list.`,
    );
  }

  const srcChain = getChainById(config.srcChainId);
  const destChain = getChainById(destChainId);
  if (!srcChain) throw new Error(`bridgeAndSettle(): unknown source chain id ${config.srcChainId}.`);
  if (!destChain) throw new Error(`bridgeAndSettle(): unknown destination chain id ${destChainId}.`);

  const bridge = await CctpBridge.create({
    walletClient: config.walletClient as never,
    srcChain,
    destChain,
    transferSpeed: config.transferSpeed ?? "fast",
  });

  const orchestrator = await BridgeOrchestrator.create({
    bridge,
    storage: new MemoryStorageRepository(),
    params: {
      mode: "standard",
      amount: config.amount,
      destinationAddress: config.destinationAddress,
      transferSpeed: config.transferSpeed ?? "fast",
    },
  });

  await orchestrator.execute();

  const state = orchestrator.getState();
  return {
    sessionId: orchestrator.getSessionId(),
    isComplete: orchestrator.isComplete(),
    hasError: orchestrator.hasError(),
    error: state && "error" in state ? (state.error as string | null) : null,
  };
}
