import { createServer } from "node:http";
import handler from "../api/mcp.js";

const port = process.env.PORT ?? 8787;
createServer((req, res) => {
  if (new URL(req.url, "http://localhost").pathname === "/mcp") return handler(req, res);
  res.writeHead(404).end();
}).listen(port, "127.0.0.1", () => console.log(`Second Look MCP listening at http://127.0.0.1:${port}/mcp`));
