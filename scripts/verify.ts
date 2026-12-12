/**
 * Start the app on disposable data, drive it like a user, keep the evidence.
 * The `verify-track-record` skill (`.claude/skills/verify-track-record/`) is the
 * guide; this is the part that never needs judgment.
 *
 *   npm run verify -- up [--seed demo [--seed-date 2026-06-20]] [--keep] [--no-build]
 *   npm run verify -- doctor
 *   npm run verify -- drive <path> [--label before|after|…] [--script <journey.ts>] [--viewport 1440x900]
 *   npm run verify -- down
 *
 * It runs the e2e Worker (`tests/e2e/wrangler.toml`: built SPA, stubbed model, no
 * Workflows, so nothing reaches Anthropic) against its own database,
 * `track_record_verify`, on its own port, 8789. `track_record_dev` holds the
 * author's real record: the guard below refuses it in code, and so does the
 * connected-database check inside `rebuildSchema`.
 *
 * Evidence goes to `.verify/evidence/<time>-<page>/` (gitignored) and survives `down`.
 */
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { buildSha } from "./build-sha";
import { PROBE_ROUTE, checkApi, checkShell, type Answer } from "./smoke-check-core";
import { DEV_SESSION_CLIENT } from "./dev-session-fixture";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const STATE = join(ROOT, ".verify");
const PID_FILE = join(STATE, "worker.pid");
const LOG_FILE = join(STATE, "worker.log");
const SESSION_FILE = join(STATE, "storage-state.json");
const EVIDENCE = join(STATE, "evidence");

export const VERIFY_PORT = Number(process.env.VERIFY_PORT ?? 8789);
export const VERIFY_ORIGIN = `http://localhost:${VERIFY_PORT}`;
export const VERIFY_DATABASE = "track_record_verify";
/** Overridable only to reach a second stack (`?proxyPort=`); the name must still be track_record_verify. */
const VERIFY_DATABASE_URL =
  process.env.VERIFY_DATABASE_URL ?? `postgresql://postgres:postgres@localhost:5432/${VERIFY_DATABASE}?sslmode=require`;
const VERIFY_SECRET = "verify-placeholder-secret-0123456789-abcdefghijklmnopqrstuvwxyz";
/** Invented, like every fixture here. */
const VERIFY_IDENTITY = { sub: "verify-local", email: "verify@example.invalid", name: "Verify Run" };
const DESKTOP = { width: 1440, height: 900 };

const [command, ...rest] = process.argv.slice(2);
const { values, positionals } = parseArgs({
  args: rest,
  allowPositionals: true,
  options: {
    seed: { type: "string" },
    // Pins the seed's "today". Left out, the seed is dated from the real today,
    // so ages read as the fixture means them against the Worker's real clock.
    "seed-date": { type: "string" },
    keep: { type: "boolean", default: false },
    "no-build": { type: "boolean", default: false },
    label: { type: "string", default: "shot" },
    script: { type: "string" },
    viewport: { type: "string" },
    // A response the app gives on purpose, e.g. `--allow "404 GET .*/api/profile$"` for a record with no profile yet.
    allow: { type: "string", multiple: true, default: [] },
  },
});

function fail(message: string): never {
  console.error(`verify: ${message}`);
  process.exit(1);
}

/** The one database this script may drop. Checked by name before any connection. */
export function assertVerifyDatabase(url: string): void {
  const name = new URL(url).pathname.replace(/^\//, "");
  if (name !== VERIFY_DATABASE) {
    fail(`refusing database "${name}": verify only ever touches ${VERIFY_DATABASE}, never track_record_dev.`);
  }
}

function workerPid(): number | null {
  if (!existsSync(PID_FILE)) return null;
  const pid = Number(readFileSync(PID_FILE, "utf8"));
  try {
    process.kill(pid, 0);
    return pid;
  } catch {
    return null;
  }
}

async function get(path: string, cookie?: string): Promise<Answer> {
  const response = await fetch(new URL(path, VERIFY_ORIGIN), {
    redirect: "manual",
    headers: { "cache-control": "no-cache", ...(cookie ? { cookie } : {}) },
    signal: AbortSignal.timeout(15_000),
  });
  return { status: response.status, contentType: response.headers.get("content-type"), body: await response.text() };
}

function sessionCookie(): string | null {
  if (!existsSync(SESSION_FILE)) return null;
  const state = JSON.parse(readFileSync(SESSION_FILE, "utf8")) as { cookies: { name: string; value: string }[] };
  return state.cookies.map((c) => `${c.name}=${c.value}`).join("; ");
}

/** Every problem with the running instance; empty means it is worth driving. */
async function diagnose(): Promise<string[]> {
  const problems: string[] = [];
  if (workerPid() === null) problems.push(`no Worker started by verify is running (${PID_FILE}). Run \`npm run verify -- up\`.`);
  let shell: Answer;
  try {
    shell = await get("/");
  } catch (error) {
    return [...problems, `${VERIFY_ORIGIN} does not answer: ${(error as Error).message}`];
  }
  problems.push(...checkShell(shell, buildSha()).map((p) => `${p} (rebuild with \`up\` after committing or changing code)`));
  problems.push(...checkApi(await get(PROBE_ROUTE)));
  const cookie = sessionCookie();
  if (!cookie) problems.push(`no session at ${SESSION_FILE}.`);
  else {
    const signedIn = await get(PROBE_ROUTE, cookie);
    if (signedIn.status !== 200) problems.push(`GET ${PROBE_ROUTE} with the verify session answered ${signedIn.status}, not 200.`);
  }
  return problems;
}

async function up() {
  // First, before anything else can connect: the record in track_record_dev is real.
  assertVerifyDatabase(VERIFY_DATABASE_URL);
  if (workerPid() !== null) fail("a verify Worker is already running. Run `npm run verify -- down` first.");
  mkdirSync(STATE, { recursive: true });
  const started = Date.now();

  if (!values.keep) {
    // Create it if missing; never drop anything here. The drop is rebuildSchema's,
    // which checks current_database() after connecting.
    const exists = psql(`select 1 from pg_database where datname = '${VERIFY_DATABASE}'`).trim() === "1";
    if (!exists) psql(`create database ${VERIFY_DATABASE}`);
    const { rebuildSchema } = await import("../tests/rebuild-schema");
    await rebuildSchema(VERIFY_DATABASE_URL);
    console.log(`verify: ${VERIFY_DATABASE} rebuilt from the migrations`);
  }

  const { createAuth } = await import("~/server/auth");
  const { createDb } = await import("~/server/db/client");
  const { createDevSession, storageState } = await import("./dev-session-core");
  const db = createDb(VERIFY_DATABASE_URL);
  const bindings = {
    DATABASE_URL: VERIFY_DATABASE_URL,
    BETTER_AUTH_SECRET: VERIFY_SECRET,
    BETTER_AUTH_URL: VERIFY_ORIGIN,
    ALLOWED_SIGNUP_EMAILS: VERIFY_IDENTITY.email,
    GOOGLE_CLIENT_ID: DEV_SESSION_CLIENT.clientId,
    GOOGLE_CLIENT_SECRET: DEV_SESSION_CLIENT.clientSecret,
  } as Parameters<typeof createAuth>[0];
  const { cookies } = await createDevSession(
    (request) => createAuth(bindings, db).handler(request),
    VERIFY_ORIGIN,
    DEV_SESSION_CLIENT,
    VERIFY_IDENTITY,
  );
  writeFileSync(SESSION_FILE, `${JSON.stringify(storageState(cookies, VERIFY_ORIGIN), null, 2)}\n`, { mode: 0o600 });
  console.log(`verify: signed in as ${VERIFY_IDENTITY.email}`);

  if (values["seed-date"] && values.seed !== "demo") fail("--seed-date only means something with --seed demo.");
  if (values.seed === "demo") await seedDemoRecord(VERIFY_DATABASE_URL, VERIFY_IDENTITY.email, seedToday(values["seed-date"]));
  else if (values.seed) fail(`unknown seed "${values.seed}"; the only one is "demo".`);

  if (!values["no-build"]) {
    console.log("verify: building the SPA (vite build)…");
    execFileSync("npx", ["vite", "build", "--logLevel", "warn"], { cwd: ROOT, stdio: "inherit" });
  }

  const log = openSync(LOG_FILE, "w");
  const worker = spawn(
    "npx",
    [
      "wrangler", "dev", "--config", "tests/e2e/wrangler.toml", "--port", String(VERIFY_PORT),
      "--ip", "localhost", "--local", "--persist-to", join(STATE, "wrangler"),
      "--var", `DATABASE_URL:${VERIFY_DATABASE_URL}`, // no shell here, so no quotes
      "--var", `BETTER_AUTH_SECRET:${VERIFY_SECRET}`,
      "--var", `BETTER_AUTH_URL:${VERIFY_ORIGIN}`,
      "--var", `GOOGLE_CLIENT_ID:${DEV_SESSION_CLIENT.clientId}`,
      "--var", `GOOGLE_CLIENT_SECRET:${DEV_SESSION_CLIENT.clientSecret}`,
      "--var", `ALLOWED_SIGNUP_EMAILS:${VERIFY_IDENTITY.email}`,
    ],
    { cwd: ROOT, detached: true, stdio: ["ignore", log, log] },
  );
  worker.unref();
  writeFileSync(PID_FILE, String(worker.pid));

  // Ready means usable: the shell is the expected build and the session works.
  const deadline = Date.now() + 120_000;
  let problems: string[] = ["not checked yet"];
  while (Date.now() < deadline) {
    problems = await diagnose().catch((error) => [String(error)]);
    if (problems.length === 0) break;
    await new Promise((r) => setTimeout(r, 1_000));
  }
  if (problems.length) {
    for (const p of problems) console.error(`verify: ${p}`);
    fail(`the Worker did not become usable in 120s. Log: ${LOG_FILE}. Run \`npm run verify -- down\` before retrying.`);
  }
  console.log(`verify: ready at ${VERIFY_ORIGIN} in ${Math.round((Date.now() - started) / 1000)}s (pid ${worker.pid})`);
}

/**
 * The seed's "today". Left out, it is the real one: the Worker and the browser
 * count "gone quiet" and "last change" against the real clock, so a seed pinned
 * to another day makes every age wrong by the gap (issue #219). The e2e seed
 * pins 2026-06-20 for assertions that need a fixed day; pass that here to match.
 */
function seedToday(value: string | undefined): Date | null {
  if (value === undefined) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(`--seed-date takes a day as YYYY-MM-DD, not "${value}".`);
  const day = new Date(`${value}T12:00:00+09:00`);
  if (Number.isNaN(day.getTime())) fail(`--seed-date "${value}" is not a real day.`);
  return day;
}

async function seedDemoRecord(databaseUrl: string, email: string, today: Date | null) {
  const { eq } = await import("drizzle-orm");
  const { createDb } = await import("~/server/db/client");
  const { users } = await import("~/server/db/schema");
  const { seedDemo } = await import("./demo-seed/demo");
  const db = createDb(databaseUrl);
  const [user] = await db.select({ id: users.id }).from(users).where(eq(users.email, email));
  if (!user) fail("the verify user was not created, so there is nothing to seed.");
  console.log(
    `verify: seeding the invented demo record, dated from ${today ? today.toISOString().slice(0, 10) : "today"} (takes a few minutes)…`,
  );
  if (!today) {
    await seedDemo(databaseUrl, user.id);
    console.log("verify: demo record seeded");
    return;
  }
  const RealDate = Date;
  const pinned = today.getTime();
  class SeedDate extends RealDate {
    constructor(...args: ConstructorParameters<DateConstructor>) {
      super(args.length ? args[0] : pinned);
    }
    static override now() {
      return pinned;
    }
  }
  globalThis.Date = SeedDate as DateConstructor;
  try {
    await seedDemo(databaseUrl, user.id);
  } finally {
    globalThis.Date = RealDate;
  }
  console.log("verify: demo record seeded");
}

async function doctor() {
  const problems = await diagnose();
  if (problems.length) {
    for (const p of problems) console.error(`doctor: ${p}`);
    process.exit(1);
  }
  console.log(`doctor: ok — ${VERIFY_ORIGIN}, build ${buildSha()}, Worker pid ${workerPid()}, session valid`);
}

async function drive() {
  const path = positionals[0] ?? fail("drive needs a path, for example `drive /record`.");
  const target = new URL(path, VERIFY_ORIGIN);
  // The target check: only ever this instance, never another origin or a real browser profile.
  if (target.origin !== VERIFY_ORIGIN) fail(`refusing ${target.origin}: drive only targets ${VERIFY_ORIGIN}.`);
  const problems = await diagnose();
  if (problems.length) fail(`doctor failed, not driving:\n  ${problems.join("\n  ")}`);

  let viewport = DESKTOP;
  if (values.viewport) {
    const [width, height] = values.viewport.split("x").map(Number);
    if (!width || !height) fail(`--viewport wants WIDTHxHEIGHT, got "${values.viewport}".`);
    viewport = { width, height };
  }

  const slug = target.pathname.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home";
  const stamp = new Date().toISOString().replace(/[:.]/g, "-");
  const dir = join(EVIDENCE, `${stamp}-${slug}`);
  mkdirSync(dir, { recursive: true });

  const { chromium } = await import("@playwright/test");
  const browser = await chromium.launch();
  // A new context per drive: nothing (viewport, cookies, tabs) carries over from the last one.
  const context = await browser.newContext({ baseURL: VERIFY_ORIGIN, viewport, storageState: SESSION_FILE });
  const page = await context.newPage();
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const failedRequests: string[] = [];
  // "Failed to load resource" repeats a failed request, which is recorded below with its URL.
  page.on("console", (m) => m.type() === "error" && !m.text().startsWith("Failed to load resource") && consoleErrors.push(m.text()));
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("response", (r) => r.status() >= 400 && failedRequests.push(`${r.status()} ${r.request().method()} ${r.url()}`));
  page.on("requestfailed", (r) => failedRequests.push(`failed ${r.method()} ${r.url()}: ${r.failure()?.errorText}`));

  let journeyError: string | null = null;
  try {
    await page.goto(target.pathname + target.search);
    await page.waitForLoadState("networkidle");
    if (values.script) {
      const journey = (await import(pathToFileURL(resolve(values.script)).href)) as {
        default: (page: import("@playwright/test").Page, evidence: { dir: string; label: string }) => Promise<void>;
      };
      await journey.default(page, { dir, label: values.label! });
      await page.waitForLoadState("networkidle");
    }
  } catch (error) {
    journeyError = (error as Error).message;
  }

  const shot = join(dir, `${values.label}.png`);
  await page.screenshot({ path: shot, fullPage: true });
  const aria = await page.locator("body").ariaSnapshot().catch(() => "");
  writeFileSync(join(dir, `${values.label}.aria.txt`), aria);
  const report = {
    path: target.pathname + target.search,
    finalUrl: page.url(),
    title: await page.title(),
    label: values.label,
    viewport,
    script: values.script ?? null,
    build: buildSha(),
    journeyError,
    consoleErrors,
    pageErrors,
    failedRequests,
    allowed: values.allow,
  };
  writeFileSync(join(dir, `${values.label}.json`), `${JSON.stringify(report, null, 2)}\n`);
  await browser.close();

  const allowed = (values.allow ?? []).map((pattern) => new RegExp(pattern));
  const unexpectedRequests = failedRequests.filter((line) => !allowed.some((re) => re.test(line)));
  const issues = [journeyError, ...consoleErrors, ...pageErrors, ...unexpectedRequests].filter(Boolean);
  console.log(`drive: ${report.path} → ${report.finalUrl} at ${viewport.width}x${viewport.height}`);
  console.log(`drive: evidence ${dir}`);
  if (issues.length) {
    for (const issue of issues) console.error(`drive: ${issue}`);
    process.exit(1);
  }
  console.log("drive: no journey, console, page or network errors");
}

function down() {
  const pid = workerPid();
  if (pid === null) {
    rmSync(PID_FILE, { force: true });
    console.log("down: no verify Worker running");
    return;
  }
  // The whole group `up` started (npx → wrangler → workerd), by pid, never by name.
  try {
    process.kill(-pid, "SIGTERM");
  } catch {
    process.kill(pid, "SIGTERM");
  }
  rmSync(PID_FILE, { force: true });
  console.log(`down: stopped pid ${pid}; evidence kept in ${EVIDENCE}`);
}

function psql(sql: string): string {
  return execFileSync(
    "docker",
    ["compose", "exec", "-T", "postgres", "psql", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-tAc", sql],
    { cwd: ROOT, encoding: "utf8" },
  );
}

const commands: Record<string, () => unknown> = { up, doctor, drive, down };
const run = command ? commands[command] : undefined;
if (!run) fail(`usage: npm run verify -- <up|doctor|drive|down>. See .claude/skills/verify-track-record/SKILL.md.`);
await run();
process.exit(0);
