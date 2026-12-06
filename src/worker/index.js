import { analyze } from "./analyze.js";

const headers = {
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

export function createWorker(assets, options) {
  return {
    async fetch(request) {
      const { pathname } = new URL(request.url);
      if (pathname === "/api/analyze") return analyze(request, options);

      const asset = assets[pathname];
      if (!Object.hasOwn(assets, pathname))
        return new Response("Not found", { status: 404 });
      if (!["GET", "HEAD"].includes(request.method)) {
        return new Response("Method not allowed", {
          status: 405,
          headers: { Allow: "GET, HEAD" },
        });
      }

      return new Response(request.method === "HEAD" ? null : asset.body, {
        headers: { ...headers, "Content-Type": asset.type },
      });
    },
  };
}
