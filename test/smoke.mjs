import express from "express";
import { z } from "zod";
import { paywall } from "../dist/paywall.js";
import { exposeAsTool, createMcpServer } from "../dist/mcp.js";
import { usdcToAtomic } from "../dist/types.js";

const results = { pass: 0, fail: 0 };

function check(label, cond) {
  if (cond) {
    results.pass++;
    console.log(`  ok  - ${label}`);
  } else {
    results.fail++;
    console.log(`  FAIL - ${label}`);
  }
}

// --- usdcToAtomic correctness (pure function, exact math check) ---
console.log("usdcToAtomic()");
check('usdcToAtomic("0.01") === "10000"', usdcToAtomic("0.01") === "10000");
check('usdcToAtomic("1") === "1000000"', usdcToAtomic("1") === "1000000");
check('usdcToAtomic("5.5") === "5500000"', usdcToAtomic("5.5") === "5500000");
check('usdcToAtomic("0") === "0"', usdcToAtomic("0") === "0");

// --- paywall() wiring: real Express app, real injectivePaymentMiddleware underneath ---
console.log("\npaywall() -> real Express middleware, unpaid request gets a real 402");

const FAKE_PRIVATE_KEY = "0x" + "11".repeat(32); // deterministic test key, not a real fund-holding key

const app = express();
app.use(
  paywall(
    {
      "GET /api/prediction/:matchId": {
        description: "AI-generated match outcome prediction",
        price: { usdc: "0.01" },
      },
    },
    {
      facilitatorPrivateKey: FAKE_PRIVATE_KEY,
      network: "testnet",
    },
  ),
);
app.get("/api/prediction/:matchId", (req, res) => {
  res.json({ matchId: req.params.matchId, prediction: "2-1" });
});

const server = app.listen(0);
const port = server.address().port;

const res = await fetch(`http://localhost:${port}/api/prediction/123`);
check("unpaid request returns HTTP 402", res.status === 402);
const body = await res.json();
check("402 body lists payment requirements (accepts array)", Array.isArray(body.accepts) && body.accepts.length === 1);
check(
  "accepted amount matches usdcToAtomic(0.01)",
  body.accepts?.[0]?.amount === usdcToAtomic("0.01"),
);
check(
  "accepted network is Injective testnet CAIP-2 id",
  body.accepts?.[0]?.network === "eip155:1439",
);
server.close();

// --- exposeAsTool() wiring: real McpServer, real registerTool call, real invocation ---
console.log("\nexposeAsTool() -> real McpServer tool registration + invocation");

const mcp = createMcpServer({ name: "test-tools", version: "0.0.1" });

let handlerCalledWith = null;
exposeAsTool(mcp, {
  name: "get_match_prediction",
  description: "Get a prediction for a match by id",
  inputSchema: { matchId: z.string() },
  handler: async (args) => {
    handlerCalledWith = args;
    return { matchId: args.matchId, prediction: "2-1" };
  },
});

// Registered tools live on the server's internal tool map; invoke the
// registered handler the same way the MCP request router would.
const registered = mcp["_registeredTools"]?.["get_match_prediction"];
check("tool was registered on the server", !!registered);

if (registered) {
  const result = await registered.handler({ matchId: "m42" }, {});
  check("handler received parsed args", handlerCalledWith?.matchId === "m42");
  check(
    "tool result content contains the JSON-stringified return value",
    typeof result.content?.[0]?.text === "string" && result.content[0].text.includes("2-1"),
  );
}

console.log(`\n${results.pass} passed, ${results.fail} failed (continued below)`);

// --- bridgeAndSettle() validation logic: real error paths, no network needed ---
console.log("\nbridgeAndSettle() -> real validation logic (unsupported chain rejected before any network call)");

const { bridgeAndSettle } = await import("../dist/bridge.js");

try {
  await bridgeAndSettle({
    walletClient: {},
    srcChainId: 999999999, // not a real CCTP-supported chain
    amount: "1.00",
    destinationAddress: "0x0000000000000000000000000000000000dEaD",
    network: "testnet",
  });
  check("unsupported source chain throws before any network call", false);
} catch (err) {
  check(
    "unsupported source chain throws before any network call",
    err instanceof Error && err.message.includes("not in @injectivelabs/cctp-bridge's"),
  );
}

console.log(`\n${results.pass} passed, ${results.fail} failed`);
process.exit(results.fail > 0 ? 1 : 0);
