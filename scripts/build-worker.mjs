import {
  copyFile,
  mkdir,
  readFile,
  readdir,
  writeFile,
} from "node:fs/promises";

const frontend = new URL("../src/frontend/", import.meta.url);
const worker = new URL("../src/worker/", import.meta.url);
const modules = ["routing.js", ...(await readdir(frontend))].filter(
  (name) => name !== "index.html",
);
const types = {
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
};

async function asset(name) {
  const source = name === "routing.js" ? worker : frontend;
  const type = types[name.slice(name.lastIndexOf("."))];
  return {
    body: await readFile(new URL(name, source), "utf8"),
    type: type + "; charset=utf-8",
  };
}

async function loadAssets() {
  const entries = await Promise.all(
    modules.map(async (name) => ["/" + name, await asset(name)]),
  );
  return Object.fromEntries([["/", await asset("index.html")], ...entries]);
}

const assets = await loadAssets();
const output = new URL("../dist/server/", import.meta.url);
await mkdir(output, { recursive: true });
await Promise.all([
  ...["analyze.js"].map((name) =>
    copyFile(new URL(name, worker), new URL(name, output)),
  ),
  writeFile(
    new URL("handler.js", output),
    await readFile(new URL("index.js", worker)),
  ),
  writeFile(
    new URL("assets.js", output),
    "export default " + JSON.stringify(assets) + ";\n",
  ),
  writeFile(
    new URL("index.js", output),
    "import assets from './assets.js';\nimport { createWorker } from './handler.js';\nexport default createWorker(assets);\n",
  ),
]);

if (process.argv.includes("--demo")) {
  const staticOutput = new URL("../dist/demo/", import.meta.url);
  await mkdir(staticOutput, { recursive: true });
  const html = assets["/"].body.replace(
    '<html lang="en">',
    '<html lang="en" data-demo-only>',
  );
  await Promise.all([
    writeFile(new URL("index.html", staticOutput), html),
    ...modules.map((name) =>
      writeFile(new URL(name, staticOutput), assets["/" + name].body),
    ),
  ]);
}
