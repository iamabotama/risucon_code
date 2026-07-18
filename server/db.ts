import { and, asc, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import {
  chapters,
  chatMessages,
  gameProgress,
  InsertChatMessage,
  InsertUser,
  stories,
  users,
} from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

// ---------------------------------------------------------------------------
// Stories & chapters (content is fully database-driven)
// ---------------------------------------------------------------------------

export async function listStories() {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(stories)
    .orderBy(asc(stories.sortOrder), asc(stories.id));
}

export async function getStoryBySlug(slug: string) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db.select().from(stories).where(eq(stories.slug, slug)).limit(1);
  return rows[0];
}

export async function getChaptersByStoryId(storyId: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(chapters)
    .where(eq(chapters.storyId, storyId))
    .orderBy(asc(chapters.chapterNumber));
}

export async function getChapter(storyId: number, chapterNumber: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(chapters)
    .where(and(eq(chapters.storyId, storyId), eq(chapters.chapterNumber, chapterNumber)))
    .limit(1);
  return rows[0];
}

// ---------------------------------------------------------------------------
// Game progress
// ---------------------------------------------------------------------------

export async function getProgress(userId: number, storyId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const rows = await db
    .select()
    .from(gameProgress)
    .where(and(eq(gameProgress.userId, userId), eq(gameProgress.storyId, storyId)))
    .limit(1);
  return rows[0];
}

export async function listUserProgress(userId: number) {
  const db = await getDb();
  if (!db) return [];
  return db.select().from(gameProgress).where(eq(gameProgress.userId, userId));
}

export async function ensureProgress(userId: number, storyId: number) {
  const db = await getDb();
  if (!db) return undefined;
  const existing = await getProgress(userId, storyId);
  if (existing) return existing;
  await db.insert(gameProgress).values({
    userId,
    storyId,
    currentChapter: 1,
    completedChapters: "[]",
    completed: false,
  });
  return getProgress(userId, storyId);
}

export async function updateProgress(
  userId: number,
  storyId: number,
  data: { currentChapter?: number; completedChapters?: string; completed?: boolean },
) {
  const db = await getDb();
  if (!db) return undefined;
  await db
    .update(gameProgress)
    .set(data)
    .where(and(eq(gameProgress.userId, userId), eq(gameProgress.storyId, storyId)));
  return getProgress(userId, storyId);
}

// ---------------------------------------------------------------------------
// Chat history
// ---------------------------------------------------------------------------

export async function getChatHistory(userId: number, storyId: number, chapterNumber: number) {
  const db = await getDb();
  if (!db) return [];
  return db
    .select()
    .from(chatMessages)
    .where(
      and(
        eq(chatMessages.userId, userId),
        eq(chatMessages.storyId, storyId),
        eq(chatMessages.chapterNumber, chapterNumber),
      ),
    )
    .orderBy(asc(chatMessages.id));
}

export async function insertChatMessage(msg: InsertChatMessage) {
  const db = await getDb();
  if (!db) return;
  await db.insert(chatMessages).values(msg);
}
