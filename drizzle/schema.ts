import { boolean, int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

/**
 * Stories: each row is a complete adventure. Adding a new story is a pure
 * database operation — no code changes required. `status` controls whether
 * the story is playable or shown as a Coming Soon stub.
 */
export const stories = mysqlTable("stories", {
  id: int("id").autoincrement().primaryKey(),
  /** URL-friendly unique slug, used in routes and QR deep links (e.g. "golden-acorn") */
  slug: varchar("slug", { length: 64 }).notNull().unique(),
  title: varchar("title", { length: 255 }).notNull(),
  tagline: text("tagline"),
  /** Legend / intro text shown on the briefing screen before chapter 1 */
  intro: text("intro"),
  /** Ending celebration text shown after the final chapter is completed */
  ending: text("ending"),
  /** Cover art URL for the story card */
  coverImageUrl: text("coverImageUrl"),
  /** Base system prompt establishing Riki's character for this story */
  systemPrompt: text("systemPrompt"),
  status: mysqlEnum("status", ["playable", "coming_soon", "draft"]).default("draft").notNull(),
  /** Display ordering on the story library screen */
  sortOrder: int("sortOrder").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Story = typeof stories.$inferSelect;
export type InsertStory = typeof stories.$inferInsert;

/**
 * Chapters: ordered scenes within a story, each tied to a physical QR
 * location at the venue. All narrative content, media, hints, and
 * per-chapter AI guidance live here so content edits need no code changes.
 */
export const chapters = mysqlTable("chapters", {
  id: int("id").autoincrement().primaryKey(),
  storyId: int("storyId").notNull(),
  /** 1-based chapter number, drives the acorn progress tracker */
  chapterNumber: int("chapterNumber").notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  /** Physical venue location slug used in QR deep links (e.g. "photo-garden") */
  locationSlug: varchar("locationSlug", { length: 64 }).notNull(),
  /** Human-readable venue location name (e.g. "Photo Garden") */
  locationName: varchar("locationName", { length: 128 }).notNull(),
  /** Narrative text shown in the story card */
  narrative: text("narrative").notNull(),
  /** Hint pointing players to the NEXT physical location */
  nextLocationHint: text("nextLocationHint"),
  /** Media slot: image/GIF/MP4 URL for the chapter scene */
  mediaUrl: text("mediaUrl"),
  /** "image" | "gif" | "video" — controls how the media slot renders */
  mediaType: varchar("mediaType", { length: 16 }).default("image"),
  /** Extra per-chapter guidance appended to the story system prompt */
  aiGuidance: text("aiGuidance"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type Chapter = typeof chapters.$inferSelect;
export type InsertChapter = typeof chapters.$inferInsert;

/**
 * Per-user, per-story progress. `completedChapters` is a JSON array of
 * chapter numbers the player has completed (found the squirrel / advanced).
 */
export const gameProgress = mysqlTable("game_progress", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  storyId: int("storyId").notNull(),
  currentChapter: int("currentChapter").default(1).notNull(),
  /** JSON array of completed chapter numbers, e.g. "[1,2,3]" (default set in app code) */
  completedChapters: text("completedChapters").notNull(),
  completed: boolean("completed").default(false).notNull(),
  startedAt: timestamp("startedAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export type GameProgress = typeof gameProgress.$inferSelect;
export type InsertGameProgress = typeof gameProgress.$inferInsert;

/**
 * Chat history between the player and Riki, scoped to a user+story+chapter
 * so each chapter keeps its own conversation thread.
 */
export const chatMessages = mysqlTable("chat_messages", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  storyId: int("storyId").notNull(),
  chapterNumber: int("chapterNumber").notNull(),
  role: mysqlEnum("role", ["user", "assistant"]).notNull(),
  content: text("content").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type ChatMessage = typeof chatMessages.$inferSelect;
export type InsertChatMessage = typeof chatMessages.$inferInsert;
