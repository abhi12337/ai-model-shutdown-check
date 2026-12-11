#!/usr/bin/env node
// ai-model-shutdown-check: find AI model IDs in your code that are shut down or scheduled to shut down.
// No dependencies, no network calls, read-only. Dates come from models.json (copied from the vendors' deprecation pages).
"use strict";
const fs = require("fs");
const path = require("path");

const DATA = JSON.parse(fs.readFileSync(path.join(__dirname, "models.json"), "utf8"));
const SITE = "https://aireviewready.in";
const EXT = new Set([".py", ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".go", ".rb", ".java", ".kt", ".cs", ".php", ".rs", ".swift",
  ".scala", ".dart", ".ex", ".exs", ".yaml", ".yml", ".json", ".toml", ".ini", ".cfg", ".conf", ".env", ".properties", ".tf", ".ipynb", ".sh", ".sql"]);
const SKIP_DIRS = new Set(["node_modules", ".git", "dist", "build", "out", "vendor", ".venv", "venv", "__pycache__", ".next", "target", "coverage", ".tox", "site-packages"]);
const SKIP_FILES = /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|poetry\.lock|Cargo\.lock|composer\.lock|go\.sum|models\.json)$/;
const MAX_BYTES = 1_000_000;

function args(argv) {
  const o = { paths: [], failWithinDays: -1, json: false, includeDocs: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--fail-within-days") o.failWithinDays = parseInt(argv[++i], 10);
    else if (a === "--json") o.json = true;
    else if (a === "--include-docs") o.includeDocs = true;
    else if (a === "-h" || a === "--help") o.help = true;
    else o.paths.push(a);
  }
  if (!o.paths.length) o.paths.push(".");
  return o;
}

function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

// One regex per model ID. Long IDs: whole-token match. Short IDs (o1, o3, gpt-4...): only quoted, or right after a model key.
function matcher(id) {
  const b = "[A-Za-z0-9._@:/-]";
  if (id.length >= 7) return new RegExp(`(?<!${b})${esc(id)}(?!${b})`);
  return new RegExp(`(["'\`])${esc(id)}\\1|model[\\w-]*["']?\\s*[:=]\\s*["']?${esc(id)}(?!${b})`, "i");
}

function walk(p, files, includeDocs) {
  let st; try { st = fs.statSync(p); } catch { return; }
  if (st.isDirectory()) {
    if (SKIP_DIRS.has(path.basename(p))) return;
    for (const f of fs.readdirSync(p)) walk(path.join(p, f), files, includeDocs);
  } else if (st.isFile() && st.size <= MAX_BYTES) {
    const ext = path.extname(p).toLowerCase(), base = path.basename(p);
    const rel = p.split(path.sep).join("/");
    if (SKIP_FILES.test(rel)) return;
    if (EXT.has(ext) || base.startsWith(".env") || (includeDocs && (ext === ".md" || ext === ".mdx"))) files.push(p);
  }
}

function daysUntil(iso, now) {  // whole calendar days (UTC) between today and the shutdown date
  const today = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), new Date(now).getUTCDate());
  return Math.round((Date.parse(iso + "T00:00:00Z") - today) / 864e5);
}
const dd = n => n + (n === 1 ? " day" : " days");

function main() {
  const o = args(process.argv.slice(2));
  if (o.help) {
    console.log("Usage: ai-model-shutdown-check [paths...] [--fail-within-days N] [--include-docs] [--json]\n" +
      "Finds AI model IDs that are shut down or scheduled to shut down (OpenAI, Claude, Gemini, Vertex AI).\n" +
      "--fail-within-days N  exit 1 if a model found shuts down within N days or already has (default: never fail)");
    return 0;
  }
  const now = Date.now();
  const models = DATA.models.map(m => ({ ...m, re: matcher(m.id) }));
  const files = []; o.paths.forEach(p => walk(p, files, o.includeDocs));
  const hits = [];
  for (const f of files) {
    let text; try { text = fs.readFileSync(f, "utf8"); } catch { continue; }
    if (text.indexOf("\0") >= 0) continue;
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.length > 2000) continue;
      for (const m of models) {
        if (line.indexOf(m.id) < 0) continue;
        if (m.re.test(line)) hits.push({ file: f.split(path.sep).join("/"), line: i + 1, m, days: daysUntil(m.shutdown, now) });
      }
    }
  }
  // the same ID can be listed for two platforms (Gemini API and Vertex AI): keep both, they have their own dates
  hits.sort((a, b) => a.days - b.days || a.file.localeCompare(b.file) || a.line - b.line);
  const gh = !!process.env.GITHUB_ACTIONS;
  const url = m => `${SITE}${m.page}?s=msc`;
  const say = h => {
    const when = h.days < 0 ? `shutdown date ${h.m.shutdown} has passed (${dd(-h.days)} ago)` : h.days === 0 ? `shutdown date is TODAY (${h.m.shutdown})` : `shuts down on ${h.m.shutdown} (in ${dd(h.days)})`;
    return `${h.m.id} ${when} on ${h.m.platform}. Replacement: ${h.m.replacement || "see vendor page"}. ${url(h.m)}`;
  };
  if (o.json) {
    console.log(JSON.stringify({ checked: DATA.checked, findings: hits.map(h => ({ file: h.file, line: h.line, id: h.m.id, platform: h.m.platform, shutdown: h.m.shutdown, days: h.days, replacement: h.m.replacement, source: h.m.source })) }, null, 1));
  } else if (!hits.length) {
    console.log(`AI Review Ready model shutdown check: no shut-down or scheduled-to-shut-down model IDs found in ${files.length} files (data checked ${DATA.checked}).`);
  } else {
    if (!gh) console.log(`AI Review Ready model shutdown check (aireviewready.in): data checked ${DATA.checked}\n`);
    for (const h of hits) {
      if (gh) console.log(`::${h.days <= 30 ? "error" : "warning"} file=${h.file},line=${h.line},title=AI model shutdown (AI Review Ready)::${say(h)}`);
      else console.log(`${h.file}:${h.line}  ${say(h)}`);
    }
    console.log(`\n${hits.length} finding(s) in ${files.length} files. Dates from the vendors' deprecation pages (checked ${DATA.checked}; OpenAI January 2027 rows re-checked 2026-12-11); the vendor's page wins if it changes.`);
    console.log(`Calendar of every shutdown: ${SITE}/models/retirement-calendar/?s=msc`);
  }
  if (gh && process.env.GITHUB_STEP_SUMMARY && hits.length) {
    const rows = hits.map(h => `| \`${h.m.id}\` | ${h.m.platform} | ${h.m.shutdown} | ${h.days < 0 ? "date passed" : dd(h.days)} | ${h.m.replacement || ""} | \`${h.file}:${h.line}\` |`);
    fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `### AI model shutdown check (AI Review Ready)\n\n| Model | Platform | Shutdown | Time left | Replacement | Where |\n|---|---|---|---|---|---|\n${rows.join("\n")}\n\nDates from the vendors' deprecation pages, via the [AI Review Ready retirement calendar](${SITE}/models/retirement-calendar/?s=msc).\n`);
  }
  if (o.failWithinDays >= 0 && hits.some(h => h.days <= o.failWithinDays)) return 1;
  return 0;
}

process.exitCode = main();
