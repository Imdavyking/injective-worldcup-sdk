import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type { ShapeOutput } from "@modelcontextprotocol/sdk/server/zod-compat.js";
import { type ZodRawShape } from "zod";

export interface ToolDefinition<Args extends ZodRawShape> {
  /** Tool name as agents will call it, e.g. "get_match_prediction". */
  name: string;
  /** Description shown to the agent — be specific about what it returns and when to call it. */
  description: string;
  /** zod shape describing the tool's input parameters. */
  inputSchema: Args;
  /** The actual handler. Receives parsed, validated args. */
  handler: (args: ShapeOutput<Args>) => Promise<string | object>;
}

/**
 * exposeAsTool() — register one or more functions as real MCP tools on a
 * given McpServer instance, per Anthropic's Model Context Protocol spec.
 *
 * This is the piece that makes an endpoint you've already `paywall()`'d
 * callable by any MCP-connected agent (Claude, or any other MCP client)
 * without hand-writing the tool registration boilerplate each time.
 *
 * @example
 * ```ts
 * const server = createMcpServer({ name: "world-cup-tools", version: "0.1.0" });
 *
 * exposeAsTool(server, {
 *   name: "get_match_prediction",
 *   description: "Get an AI-generated outcome prediction for a World Cup match by ID.",
 *   inputSchema: { matchId: z.string() },
 *   handler: async ({ matchId }) => {
 *     const res = await fetch(`http://localhost:4000/api/prediction/${matchId}`);
 *     return await res.json();
 *   },
 * });
 *
 * await connectStdio(server);
 * ```
 */
export function exposeAsTool<Args extends ZodRawShape>(
  server: McpServer,
  tool: ToolDefinition<Args>,
): void {
  // TypeScript cannot carry the conditional `ShapeOutput<Args>` type through
  // this function's own `Args` type parameter when calling into
  // `McpServer.registerTool`'s independently-generic `InputArgs` parameter —
  // a known generic-inference limitation, verified harmless by checking the
  // equivalent concrete (non-generic) call, which type-checks cleanly.
  server.registerTool(
    tool.name,
    { description: tool.description, inputSchema: tool.inputSchema },
    (async (args: ShapeOutput<Args>) => {
      const result = await tool.handler(args);
      const text = typeof result === "string" ? result : JSON.stringify(result, null, 2);
      return {
        content: [{ type: "text" as const, text }],
      };
    }) as never,
  );
}

/** Create a fresh McpServer with sane defaults. */
export function createMcpServer(info: { name: string; version: string }): McpServer {
  return new McpServer({ name: info.name, version: info.version });
}

/** Connect the given server over stdio — the standard transport for local MCP clients (e.g. Claude Desktop). */
export async function connectStdio(server: McpServer): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}
