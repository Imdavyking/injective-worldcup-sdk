# @reqnetic/injective-sdk

A developer SDK that makes any endpoint **paywalled in USDC, cross-chain payable, and agent-callable** in three function calls — built for the Injective Global Cup.

Other builders are shipping World Cup apps under a tight deadline. Wiring x402 micropayments, CCTP cross-chain settlement, and MCP tool exposure separately is repetitive, error-prone boilerplate. This SDK collapses that into three primitives:

```ts
paywall(routes, config); // gate an Express route behind x402 USDC micropayments on Injective
bridgeAndSettle(config); // move USDC from any CCTP chain onto Injective for a user/agent
exposeAsTool(server, tool); // expose that same logic as a real MCP tool any agent can call
```

## What problem this solves

World Cup fan apps (prediction markets, live oracles, pay-per-highlight clips, loyalty rewards) all need the same plumbing: a way to charge small amounts, accept payment from fans on whatever chain they're already holding USDC on, and make that functionality usable by AI agents, not just browsers. This SDK is that plumbing, pre-wired for Injective.

## How Injective's technologies are used

| Tech             | Where            | What it does here                                                                                                                                                                                                                                                                                                   |
| ---------------- | ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **x402**         | `src/paywall.ts` | Wraps `@injectivelabs/x402`'s `injectivePaymentMiddleware`. Converts a human USDC amount (`"0.01"`) into the CAIP-2 network id + token address + atomic-unit payment requirements x402 expects, and returns real 402 responses with a `PAYMENT-REQUIRED` header when a route is called unpaid.                      |
| **CCTP (USDC)**  | `src/bridge.ts`  | Wraps `@injectivelabs/cctp-bridge`'s `CctpBridge` + `BridgeOrchestrator`. Burns native USDC on a source chain (any of the 20 chains in `SUPPORTED_CHAINS`, e.g. Base, Arbitrum, Ethereum) and mints native USDC on Injective EVM (chain 1776 mainnet / 1439 testnet, CCTP domain 29) — no wrapped-asset bridge hop. |
| **MCP Server**   | `src/mcp.ts`     | Wraps `@modelcontextprotocol/sdk`'s `McpServer.registerTool()`. Any function you write — including one you've already gated with `paywall()` — becomes a real MCP tool an agent can discover and call, with zod-validated inputs.                                                                                   |
| **Agent Skills** | `skills/`        | Two bundled skills (`world-cup-fan-rewards`, `world-cup-prediction-agent`) that teach an agent the calling convention for x402-paywalled, MCP-exposed endpoints built with this SDK — including how to handle a 402 correctly instead of treating it as a failure.                                                  |

## Is Injective integrated?

Yes, directly: `paywall()` settles against Injective EVM's real chain ids and CAIP-2 identifiers (`eip155:1776` mainnet, `eip155:1439` testnet) via the official `@injectivelabs/x402` package, and `bridgeAndSettle()` targets Injective as the CCTP destination domain via the official `@injectivelabs/cctp-bridge` package. Both are Injective Labs' own published packages, not third-party wrappers.

## What it does / how users interact with it

This is a dev tool, not an end-user app — the "user" is another World Cup hackathon builder. They:

1. `npm install @reqnetic/injective-sdk`
2. Wrap an existing Express route in `paywall()` to charge fans (or agents) a few cents in USDC per call.
3. Optionally call `bridgeAndSettle()` if they want to accept payment from a fan holding USDC on a different chain.
4. Call `exposeAsTool()` on the same handler so the endpoint is immediately usable by MCP-connected agents, no extra tool-schema boilerplate.

See `examples/demo-server.ts` for a complete reference: a pay-per-prediction World Cup API built entirely from the SDK's public exports.

## Verification status

- `npm run build` — compiles clean against the real `@injectivelabs/x402`, `@injectivelabs/cctp-bridge`, and `@modelcontextprotocol/sdk` type definitions (no `any`-typed escape hatches except one narrowly-scoped, documented generic-inference workaround in `src/mcp.ts`).
- `npm test` — runs `test/smoke.mjs`, a real runtime test: spins up an actual Express server with `paywall()` and confirms a live unpaid request gets a real HTTP 402 with correct payment requirements; registers a real MCP tool via `exposeAsTool()` and invokes it; checks `bridgeAndSettle()`'s validation logic. **12/12 passing.**
- `bridgeAndSettle()`'s on-chain burn/mint path is not exercised by an automated test in this repo — that requires a funded testnet wallet and live RPC access, which needs to be run manually with real credentials (see "Try it live" below).

## Try it live

```bash
npm install
npm run build
npm test                      # runs the automated suite above

# Run the reference demo (paywalled HTTP API + MCP tool server):
FACILITATOR_PRIVATE_KEY=0x... npx tsx examples/demo-server.ts
curl http://localhost:4000/api/prediction/arg-fra-final   # expect a 402
```

To exercise `bridgeAndSettle()` for real, supply a funded testnet wallet client and call it directly — see the docstring in `src/bridge.ts` for the exact config shape.

## Project structure

```
src/
  paywall.ts      x402 route-gating wrapper
  bridge.ts       CCTP cross-chain USDC settlement wrapper
  mcp.ts          MCP tool exposure wrapper
  types.ts        shared config types + usdcToAtomic()
examples/
  demo-server.ts  pay-per-prediction reference app using only public SDK exports
skills/
  world-cup-fan-rewards/SKILL.md
  world-cup-prediction-agent/SKILL.md
test/
  smoke.mjs       real runtime assertions (not mocks) against the built dist
```
