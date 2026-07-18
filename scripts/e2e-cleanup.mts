import { getDb } from "../server/db";
import { users, gameProgress, chatMessages } from "../drizzle/schema";
import { eq } from "drizzle-orm";
const db = (await getDb())!;
const [u] = await db.select().from(users).where(eq(users.openId, "e2e-test-player"));
if (u) {
  await db.delete(gameProgress).where(eq(gameProgress.userId, u.id));
  await db.delete(chatMessages).where(eq(chatMessages.userId, u.id));
  await db.delete(users).where(eq(users.id, u.id));
  console.log("cleaned e2e test user", u.id);
} else console.log("no e2e user found");
process.exit(0);
