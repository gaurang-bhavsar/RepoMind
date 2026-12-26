import { analyze, impact, sample } from "./core.js";
const $ = (id) => document.getElementById(id);
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const base = (p) => p.split("/").pop();
const tabs = [
  "Architecture",
  "Files",
  "Impact",
  "Onboarding",
  "History",
  "Source",
];
let data,
  files,
  current,
  tab,
  dist,
  box,
  selected,
  aiText = "";
const pos = (p) => files.findIndex((f) => f.path === p);
const chip = (p) =>
  `<button class="chip" data-file="${pos(p)}">${esc(p)}</button>`;
async function post(body) {
  const r = await fetch("/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await r.json();
  if (!r.ok) throw Error(json.error || "Request failed");
  return json;
}
function start(d) {
  data = d;
  files = analyze(d.files);
  current = files[d === sample ? 3 : 0];
  tab = 0;
  selected = null;
  aiText = "";
  $("answer").textContent = $("search").value = $("msg").textContent = "";
  $("label").textContent =
    (d === sample ? "SAMPLE PROJECT" : "PUBLIC REPO · " + d.branch) +
    "   /   " +
    files.length +
    " OF " +
    (d.total || files.length) +
    (d.truncated ? "+" : "") +
    " FILES   /   " +
    files.reduce((n, f) => n + f.deps.length, 0) +
    " IMPORT LINKS";
  $("title").textContent = d.repo;
  $("q").placeholder =
    d === sample
      ? "Where does an order get saved?"
      : "How does this project work?";
  render();
}
$("load").onsubmit = async (e) => {
  e.preventDefault();
  $("msg").textContent = "Reading GitHub source files…";
  const btn = e.target.querySelector("button");
  btn.disabled = $("demo").disabled = true;
  try {
    start(await post({ repo: $("repo").value }));
  } catch (err) {
    $("msg").textContent = err.message;
  } finally {
    btn.disabled = $("demo").disabled = false;
  }
};
$("demo").onclick = () => {
  $("repo").value = "";
  start(sample);
};
function guide() {
  return files
    .map((f, i) => ({
      i,
      f,
      reason:
        i === 0
          ? "Start here and follow outgoing imports"
          : /test|spec/i.test(f.path)
            ? "Review expected behaviour"
            : "Trace " +
              (f.symbols
                .map((s) => s.name)
                .slice(0, 4)
                .join(", ") || "module setup"),
      count: impact(files, f.path).size,
    }))
    .sort((a, b) => (a.i === 0 ? -1 : b.i === 0 ? 1 : b.count - a.count));
}
function render() {
  dist = impact(files, current.path);
  $("nav").innerHTML = tabs
    .map(
      (t, i) =>
        `<button data-tab="${i}" class="${i === tab ? "active" : ""}">${t}</button>`,
    )
    .join("");
  $("inspect").innerHTML =
    `<small>SELECTED MODULE</small><h3>${esc(current.path)}</h3><p>${current.code.split("\n").length} lines · ${current.symbols.length} symbols · ${dist.size} potential dependents</p>
 <button data-tab="5">View source</button> <button data-tab="2">Trace impact ↗</button>
 ${current.deps.length ? "<p>Imports</p>" + current.deps.map(chip).join("") : ""}
 ${current.symbols.length ? "<p>Jump to definition</p>" + current.symbols.map((s) => `<button class="chip" data-line="${s.line}">${esc(s.name)} · L${s.line}</button>`).join("") : ""}`;
  $("suggest").innerHTML = [
    "Explain architecture",
    "Find by intent",
    "Review impact",
    "Write docs",
  ]
    .map((t, i) => `<button data-ai="${i}">${t}</button>`)
    .join("");
  const view = $("view"),
    q = $("search").value.trim().toLowerCase();
  const matches = files.filter((f) =>
    (f.path + " " + f.code).toLowerCase().includes(q),
  );
  view.className = tab === 0 ? "graph" : "";
  $("controls").hidden = tab !== 0;
  $("legend").textContent = [
    "Mint = selected   ·   Amber = potential dependents   ·   Arrow → import   ·   Drag to pan",
    "Select a file to inspect it",
    "Static file dependencies only. Verify changes with tests.",
    "Suggested order based on filename and dependency reach",
    "Up to 30 recent commits",
    "Indexed snapshot · line numbers",
  ][tab];
  if (tab === 0) {
    draw(matches);
    return;
  }
  const item = (i, title, sub) =>
    `<button class="item" data-file="${i}">${esc(title)}<small>${esc(sub)}</small></button>`;
  view.innerHTML = [
    null,
    () =>
      matches
        .map((f) =>
          item(
            pos(f.path),
            f.path,
            q
              ? f.code
                  .split("\n")
                  .find((l) => l.toLowerCase().includes(q))
                  ?.trim()
                  .slice(0, 120) || "Path match"
              : f.deps.length + " imports · " + f.symbols.length + " symbols",
          ),
        )
        .join("") || '<p class="content">No matches in indexed files.</p>',
    () =>
      `<div class="content"><small>CHANGE IMPACT</small><h2>${dist.size} potentially affected files</h2><p>If you change ${esc(current.path)}, review these importers first. An empty list means no incoming links were detected in the sample.</p></div>` +
      [...dist]
        .map(([p, d]) =>
          item(
            pos(p),
            p,
            (d === 1 ? "Direct importer" : d + " hops away") +
              (/test|spec/i.test(p) ? " · test" : ""),
          ),
        )
        .join(""),
    () =>
      guide()
        .map(({ i, f, reason, count }, k) =>
          item(
            i,
            k + 1 + ". " + f.path,
            reason + " · " + count + " dependents",
          ),
        )
        .join(""),
    () =>
      data.history
        .map(
          (h) =>
            `<div class="item"><small>${esc(h.date?.slice(0, 10))} · ${esc(h.sha.slice(0, 7))}</small><p>${esc(h.message)}</p></div>`,
        )
        .join("") ||
      '<p class="content">Load a public GitHub repo to see available commits.</p>',
    () =>
      `<div class="content">${esc(current.path)}<pre>${current.code
        .split("\n")
        .map(
          (l, i) =>
            `<span ${i + 1 === selected ? 'id="target" class="line"' : ""}>${String(i + 1).padStart(4)}   ${esc(l)}</span>`,
        )
        .join("\n")}</pre></div>`,
  ][tab]();
  view.scrollTop = 0;
  $("target")?.scrollIntoView({ block: "center" });
}
function draw(matches) {
  const levels = new Map(),
    seen = new Set();
  function depth(f) {
    if (seen.has(f)) return levels.get(f) || 0;
    seen.add(f);
    const d = Math.min(
      5,
      Math.max(0, ...f.deps.map((p) => 1 + depth(files[pos(p)]))),
    );
    levels.set(f, d);
    return d;
  }
  files.forEach(depth);
  const cols = [];
  files.forEach((f, i) => {
    const d = levels.get(f);
    (cols[d] ??= []).push(i);
  });
  const w = cols.length * 230,
    h = Math.max(3, ...cols.map((c) => c.length)) * 105;
  const points = [];
  cols.forEach((c, j) =>
    c.forEach(
      (i, k) =>
        (points[i] = [
          w - 230 * (j + 1) + 28,
          h / 2 + (k - (c.length - 1) / 2) * 105 - 30,
        ]),
    ),
  );
  let edges = "",
    nodes = "";
  files.forEach((f, i) => {
    const [x, y] = points[i],
      active = f === current,
      color = active ? "#94f6c9" : dist.has(f.path) ? "#f6bf74" : "#89b5e8";
    for (const p of f.deps) {
      const [a, b] = points[pos(p)],
        mid = (x + 174 + a) / 2;
      const line =
        a === x
          ? `M${x} ${y + 30} q-50 ${(b - y) / 2} 0 ${b - y}`
          : `M${x + 174} ${y + 30} C${mid} ${y + 30} ${mid} ${b + 30} ${a - 4} ${b + 30}`;
      edges += `<path d="${line}" fill="none" stroke="${active || p === current.path ? "#8adfc3" : "#475f77"}" stroke-width="2" marker-end="url(#arrow)"/>`;
    }
    const name = base(f.path);
    nodes += `<g role="button" tabindex="0" data-file="${i}" opacity="${matches.includes(f) ? 1 : 0.25}" transform="translate(${x} ${y})"><title>${esc(f.path)}</title><rect width="174" height="60" rx="10" fill="${active ? "#163f3b" : "#1a2b3d"}" stroke="${color}" stroke-width="${active ? 2.5 : 1}"/><circle cx="15" cy="20" r="4" fill="${color}"/><text x="26" y="25" fill="white" font-family="monospace" font-size="13">${esc(name.length > 18 ? name.slice(0, 15) + "…" : name)}</text><text x="14" y="45" font-size="11" fill="${color}">${esc((f.path.split("/").at(-2) || "root").slice(0, 14))} · ${f.symbols.length} symbols</text></g>`;
  });
  $("view").innerHTML =
    `<svg id="map"><defs><marker id="arrow" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0 0L6 3L0 6" fill="#86a9b8"/></marker></defs>${edges + nodes}</svg>`;
  const map = $("map");
  const update = () => map.setAttribute("viewBox", box.join(" "));
  $("fit").onclick = () => {
    box = [0, 0, w, h];
    update();
  };
  if (!box || box.repo !== data.repo) $("fit").click();
  box.repo = data.repo;
  update();
  function zoom(k) {
    if (box[2] * k < 120 || box[2] * k > w * 4) return;
    box[0] += (box[2] * (1 - k)) / 2;
    box[1] += (box[3] * (1 - k)) / 2;
    box[2] *= k;
    box[3] *= k;
    update();
  }
  $("plus").onclick = () => zoom(0.78);
  $("minus").onclick = () => zoom(1.28);
  map.onpointerdown = (e) => {
    if (e.target.closest("g")) return;
    map.setPointerCapture(e.pointerId);
    let x = e.clientX,
      y = e.clientY;
    map.onpointermove = (e) => {
      const scale = map.getScreenCTM().a;
      box[0] -= (e.clientX - x) / scale;
      box[1] -= (e.clientY - y) / scale;
      x = e.clientX;
      y = e.clientY;
      update();
    };
  };
  map.onpointerup = map.onpointercancel = () => (map.onpointermove = null);
}
$("search").oninput = () => {
  tab = 1;
  render();
};
document.onkeydown = (e) => {
  if (e.key === "Enter" && e.target.matches("g[role]"))
    e.target.dispatchEvent(new MouseEvent("click", { bubbles: true }));
};
document.onclick = (e) => {
  const el = e.target.closest("[data-file],[data-tab],[data-line],[data-ai]");
  if (!el) return;
  const d = el.dataset;
  if (d.ai !== undefined) return ask(+d.ai);
  selected = null;
  if (d.file !== undefined) {
    current = files[+d.file];
    tab = tab === 1 ? 5 : 0;
  }
  if (d.tab !== undefined) tab = +d.tab;
  if (d.line) {
    selected = +d.line;
    tab = 5;
  }
  render();
};
$("ask").onsubmit = (e) => {
  e.preventDefault();
  ask();
};
async function ask(i) {
  const query = $("q").value.trim();
  if (i === 1 && !query) {
    $("q").focus();
    $("answer").textContent =
      "Describe the behaviour to find in the box above.";
    return;
  }
  const question =
    [
      "Explain the architecture and trace one flow.",
      "Rank relevant files and functions for this intent with evidence: " +
        query,
      "What could break if this module changes? Give a test plan.",
      "Write developer documentation for the selected module including APIs and examples.",
    ][i] || query;
  const snapshot = data,
    target = current;
  const context = JSON.stringify({
    selected: current.path,
    dependents: [...dist],
    files: [current, ...files.filter((f) => f !== current)].map((f) => ({
      path: f.path,
      imports: f.deps,
      symbols: f.symbols.slice(0, 12).map((s) => s.name),
      excerpt: f.code.slice(0, f === current ? 5000 : 800),
    })),
  });
  $("answer").textContent = "Reading source…";
  document.querySelectorAll(".ai button").forEach((b) => (b.disabled = true));
  try {
    const { answer } = await post({ action: "ai", question, context });
    if (snapshot === data) {
      aiText = target.path + " — " + question + "\n\n" + answer;
      $("answer").textContent = aiText;
    }
  } catch (err) {
    if (snapshot === data) $("answer").textContent = err.message;
  } finally {
    document
      .querySelectorAll(".ai button")
      .forEach((b) => (b.disabled = false));
  }
}
$("download").onclick = () => {
  const text = [
    "# " + data.repo,
    $("label").textContent,
    "## Suggested reading order",
    ...guide().map(
      ({ f, reason }, i) =>
        i +
        1 +
        ". " +
        f.path +
        " — " +
        reason +
        "\n   Imports " +
        (f.deps.join(", ") || "none detected"),
    ),
    "## Potential impact of editing " + current.path,
    [...dist.keys()].join(", ") || "No indexed importers.",
    aiText,
  ].join("\n\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: "text/markdown" }));
  a.download = "RepoMind-guide.md";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
};
start(sample);
