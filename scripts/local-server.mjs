import http from "node:http";
import { Readable } from "node:stream";
import "./build-worker.mjs";

const { default: worker } = await import("../dist/server/index.js");

const portFlag = process.argv.indexOf("--port");
const port = portFlag === -1 ? 3000 : Number(process.argv[portFlag + 1]);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("Use --port with an integer between 1 and 65535.");
}

const origin = `http://localhost:${port}`;
const server = http.createServer(async (request, response) => {
  try {
    const init = { method: request.method, headers: request.headers };
    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = Readable.toWeb(request);
      init.duplex = "half";
    }
    const result = await worker.fetch(new Request(origin + request.url, init));
    response.writeHead(result.status, Object.fromEntries(result.headers));
    response.end(Buffer.from(await result.arrayBuffer()));
  } catch {
    if (!response.headersSent) response.writeHead(500);
    response.end("Server error");
  }
});

server.listen(port, "127.0.0.1", () =>
  console.log(`Voice to Momentum is running at ${origin}`),
);
