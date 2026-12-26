export function analyze(files) {
  const table = new Map();
  for (const f of files) {
    const name = f.path.replace(/\.[^.]+$/, "");
    table.set(name, f.path);
    if (/\/(index|__init__)$/.test(name))
      table.set(name.replace(/\/[^/]+$/, ""), f.path);
  }
  return files.map((f) => {
    const py = f.path.endsWith(".py"),
      deps = new Set(),
      symbols = [];
    function add(name) {
      let resolved =
        table.get(name) || table.get(name.replace(/\.[cm]?[jt]sx?$/, ""));
      if (resolved && resolved !== f.path) deps.add(resolved);
    }
    const dir = f.path.split("/").slice(0, -1);
    if (py) {
      for (const m of f.code.matchAll(
        /^\s*(?:from\s+([.\w]+)\s+import\s+|import\s+)([^#\n]+)/gm,
      )) {
        let prefix = m[1] || "",
          dots = prefix.match(/^\.+/)?.[0].length || 0;
        let parts = [
          ...(dots ? dir.slice(0, Math.max(0, dir.length - dots + 1)) : []),
          ...prefix.slice(dots).split(".").filter(Boolean),
        ];
        add(parts.join("/"));
        for (const item of m[2].split(",")) {
          const mod = item
            .replace(/[()]/g, "")
            .trim()
            .split(/\s/)[0]
            .replaceAll(".", "/");
          add([...parts, mod].join("/"));
          if (!prefix) add([...dir, mod].join("/"));
        }
      }
    } else
      for (const m of f.code.matchAll(
        /(?:\bfrom\s*|\bimport\s*(?:\(\s*)?|\brequire\s*\(\s*)['"]([^'"]+)['"]/g,
      )) {
        let spec = m[1];
        if (spec.startsWith("@/")) {
          add("src/" + spec.slice(2));
          add(spec.slice(2));
          continue;
        }
        if (!spec.startsWith(".")) continue;
        const parts = [...dir];
        for (const p of spec.split("/"))
          if (p === "..") parts.pop();
          else if (p !== ".") parts.push(p);
        add(parts.join("/"));
      }
    f.code.split("\n").forEach((line, i) => {
      const match = line.match(
        /^(?:\s*)(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:(?:function|class|def)\s+([\w$]+)|(?:const|let|var)\s+([\w$]+)\s*=.*=>)/,
      );
      if (match) symbols.push({ name: match[1] || match[2], line: i + 1 });
    });
    return { ...f, deps: [...deps], symbols };
  });
}
export function impact(files, path) {
  const distance = new Map([[path, 0]]);
  for (const [p, d] of distance)
    for (const f of files)
      if (f.deps.includes(p) && !distance.has(f.path))
        distance.set(f.path, d + 1);
  distance.delete(path);
  return distance;
}
export const sample = {
  repo: "demo/parcel",
  description: "A small order processing service",
  files: Object.entries({
    "server.ts":
      "import { checkout } from './routes/checkout'\nimport { status } from './routes/status'\nexport function handle(req) {\n  return req.method === 'POST' ? checkout(req.body) : status(req.id)\n}",
    "routes/checkout.ts":
      "import { createOrder } from '../services/orders'\nimport { validate } from '../lib/validate'\nexport function checkout(cart) {\n  validate(cart)\n  return createOrder(cart)\n}",
    "routes/status.ts":
      "import { find } from '../services/orders'\nexport function status(id) { return find(id)?.state ?? 'missing' }",
    "services/orders.ts":
      "import { total } from './pricing'\nimport { db } from '../lib/store'\nexport function createOrder(cart) {\n  const id = crypto.randomUUID()\n  db.set(id, {state:'received', amount:total(cart)})\n  return id\n}\nexport function find(id) { return db.get(id) }",
    "services/pricing.ts":
      "export function total(cart) {\n  return cart.reduce((sum,item) => sum + item.price * item.qty, 0)\n}",
    "lib/store.ts": "export const db = new Map()",
    "lib/validate.ts":
      "export function validate(cart) {\n  if (!Array.isArray(cart) || !cart.length) throw Error('Empty cart')\n}",
    "tests/orders.test.ts":
      "import { createOrder, find } from '../services/orders'\nexport function testOrder() {\n  const id = createOrder([{price:10, qty:2}])\n  console.assert(find(id).amount === 20)\n}",
  }).map(([path, code]) => ({ path, code })),
  history: [],
};
