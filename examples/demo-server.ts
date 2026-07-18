/**
 * World Cup Pay-Per-Prediction — reference app
 *
 * Demonstrates the SDK end to end:
 *  1. paywall()      gates a match-prediction endpoint behind x402 USDC micropayments
 *  2. exposeAsTool()  makes the same prediction logic callable by any MCP agent
 *
 * Run:
 *   FACILITATOR_PRIVATE_KEY=0x... node --loader ts-node/esm examples/demo-server.ts
 * (or compile with tsc and run the .js output)
 */
import express from "express";
import { z } from "zod";
import {
  paywall,
  exposeAsTool,
  createMcpServer,
  connectStdio,
} from "../src/index.js";

// --- shared prediction logic, used by both the paid HTTP route and the MCP tool ---
function predictMatch(matchId: string): { matchId: string; prediction: string; confidence: number } {
  // Placeholder logic — swap in a real model / stats pipeline.
  const seed = [...matchId].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const scores = ["1-0", "2-1", "1-1", "2-0", "0-0"];
  return {
    matchId,
    prediction: scores[seed % scores.length],
    confidence: 0.5 + (seed % 40) / 100,
  };
}

// --- 1. HTTP API, paywalled ---
const app = express();

app.use(
  paywall(
    {
      "GET /api/prediction/:matchId": {
        description: "AI-generated World Cup match outcome prediction",
        price: { usdc: "0.01" },
      },
    },
    {
      facilitatorPrivateKey: process.env.FACILITATOR_PRIVATE_KEY as `0x${string}`,
      network: (process.env.INJECTIVE_NETWORK as "mainnet" | "testnet") ?? "testnet",
    },
  ),
);

app.get("/api/prediction/:matchId", (req, res) => {
  res.json(predictMatch(req.params.matchId));
});

const port = Number(process.env.PORT ?? 4000);
app.listen(port, () => {
  console.log(`Pay-per-prediction API listening on :${port}`);
  console.log(`Try: curl http://localhost:${port}/api/prediction/arg-fra-final`);
  console.log("(expect a 402 with payment requirements — that's the paywall working)");
});

// --- 2. Same logic, exposed as an MCP tool for agents ---
const mcp = createMcpServer({ name: "world-cup-prediction-tools", version: "0.1.0" });

exposeAsTool(mcp, {
  name: "get_match_prediction",
  description:
    "Get an AI-generated outcome prediction for a World Cup match by match ID (e.g. 'arg-fra-final').",
  inputSchema: { matchId: z.string() },
  handler: async ({ matchId }) => predictMatch(matchId),
});

// Only connect stdio when explicitly run as an MCP server (avoids clashing
// with the HTTP demo above when both are started from the same process).
if (process.env.RUN_MCP_STDIO === "1") {
  await connectStdio(mcp);
}
