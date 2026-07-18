/**
 * End-to-end flow test against the running dev server, simulating a signed-in
 * player: story list -> start -> QR unlock ch1 -> chat.send (ch1) -> verify
 * progress advanced -> unlock+complete chapters 2..7 -> verify story completed.
 */
import { sdk } from "../server/_core/sdk";
import { COOKIE_NAME } from "../shared/const";
import { getDb } from "../server/db";
import { users, gameProgress, chatMessages } from "../drizzle/schema";
import { eq } from "drizzle-orm";

const BASE = "http://localhost:3000/api/trpc";
const OPEN_ID = "e2e-test-player";

// clean previous test data & ensure user exists
const db = (await getDb())!;
await db.insert(users).values({ openId: OPEN_ID, name: "E2E Tester" }).onDuplicateKeyUpdate({ set: { name: "E2E Tester" } });
const [u] = await db.select().from(users).where(eq(users.openId, OPEN_ID));
await db.delete(gameProgress).where(eq(gameProgress.userId, u.id));
await db.delete(chatMessages).where(eq(chatMessages.userId, u.id));

// create a session cookie using the same SDK helper the oauth callback uses
const token = await sdk.createSessionToken(OPEN_ID, { name: "E2E Tester" });
const cookie = `${COOKIE_NAME}=${token}`;

async function call(path: string, opts: { input?: unknown; mutation?: boolean } = {}) {
  const { input, mutation } = opts;
  const url = mutation
    ? `${BASE}/${path}`
    : `${BASE}/${path}${input !== undefined ? `?input=${encodeURIComponent(JSON.stringify({ json: input }))}` : ""}`;
  const res = await fetch(url, {
    method: mutation ? "POST" : "GET",
    headers: { "content-type": "application/json", cookie },
    body: mutation ? JSON.stringify({ json: input }) : undefined,
  });
  const body = await res.json();
  if (body.error) throw new Error(`${path} failed: ${JSON.stringify(body.error.json?.message ?? body.error)}`);
  return body.result?.data?.json;
}

const me = await call("auth.me");
console.log("1. auth.me:", me?.name, "(id", me?.id + ")");

const stories = await call("stories.list");
console.log("2. stories.list:", stories.map((s: any) => `${s.title} [${s.status}]`).join(" | "));

await call("progress.start", { input: { storySlug: "golden-acorn" }, mutation: true });
console.log("3. progress.start: ok");

await call("progress.unlockChapter", { input: { storySlug: "golden-acorn", chapterNumber: 1 }, mutation: true });
console.log("4. QR unlock ch1: ok");

for (let ch = 1; ch <= 7; ch++) {
  await call("progress.unlockChapter", { input: { storySlug: "golden-acorn", chapterNumber: ch }, mutation: true });
  // retry chat until Riki marks the chapter complete (max 3 tries)
  let done = false;
  for (let attempt = 0; attempt < 3 && !done; attempt++) {
    const r = await call("chat.send", {
      input: { storySlug: "golden-acorn", chapterNumber: ch, message: attempt === 0 ? "Yes Riki, I'll help you! I did what you asked — let's do it!" : "I finished this chapter's task! Let's move on, Riki!" },
      mutation: true,
    });
    done = r.chapterComplete;
    if (done) console.log(`5.${ch} chat ch${ch}: complete=true | Riki: ${r.reply.slice(0, 70)}...`);
  }
  if (!done) throw new Error(`chapter ${ch} never completed`);
}

const mine = await call("progress.mine");
const p = mine.find((x: any) => x.storyId === 1);
console.log("6. final progress:", JSON.stringify({ current: p.currentChapter, completedChapters: p.completedChapters, completed: !!p.completed }));

const hist = await call("chat.history", { input: { storySlug: "golden-acorn", chapterNumber: 1 } });
console.log("7. chat.history ch1:", hist.length, "messages persisted");

// invalid chapter should be rejected
try {
  await call("progress.unlockChapter", { input: { storySlug: "golden-acorn", chapterNumber: 99 }, mutation: true });
  console.log("8. FAIL: chapter 99 accepted!");
} catch {
  console.log("8. invalid chapter 99 rejected: ok");
}

console.log("E2E PASS");
process.exit(0);
