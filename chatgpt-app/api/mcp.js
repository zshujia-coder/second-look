import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { createSecondLook } from "../src/mcp.js";

export function mcpHandler(options) {
  return async (req, res) => {
    const server = createSecondLook(options);
    const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
    res.on("close", () => { void server.close(); });
    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch {
      if (!res.headersSent) {
        res.writeHead(500, { "content-type": "application/json" });
        res.end(JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32603, message: "Second Look could not complete the request." } }));
      } else if (!res.writableEnded) {
        res.end();
      }
    }
  };
}

export default mcpHandler();
