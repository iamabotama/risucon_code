import { describe, expect, it, vi, beforeEach } from "vitest";
import type { TrpcContext } from "./_core/context";

// Mock the db module so tests run without a live database
vi.mock("./db", () => ({
  listStories: vi.fn(),
  getStoryBySlug: vi.fn(),
  getChaptersByStoryId: vi.fn(),
  getChapter: vi.fn(),
  getProgress: vi.fn(),
  listUserProgress: vi.fn(),
  ensureProgress: vi.fn(),
  updateProgress: vi.fn(),
  getChatHistory: vi.fn(),
  insertChatMessage: vi.fn(),
  upsertUser: vi.fn(),
  getUserByOpenId: vi.fn(),
}));

vi.mock("./riki", async importOriginal => {
  const actual = await importOriginal<typeof import("./riki")>();
  return {
    ...actual,
    askRiki: vi.fn(),
  };
});

import { appRouter } from "./routers";
import * as db from "./db";
import { askRiki, buildRikiSystemPrompt } from "./riki";

const mockStory = {
  id: 1,
  slug: "golden-acorn",
  title: "Riki & the Golden Acorn",
  tagline: "Find the acorn!",
  intro: "The legend...",
  ending: "Hooray!",
  coverImageUrl: null,
  systemPrompt: "You are Riki.",
  status: "playable" as const,
  sortOrder: 1,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockChapters = Array.from({ length: 7 }, (_, i) => ({
  id: i + 1,
  storyId: 1,
  chapterNumber: i + 1,
  title: `Chapter ${i + 1}`,
  locationSlug: `loc-${i + 1}`,
  locationName: `Location ${i + 1}`,
  narrative: `Narrative ${i + 1}`,
  nextLocationHint: i < 6 ? `Go to Location ${i + 2}` : null,
  mediaUrl: null,
  mediaType: "image",
  aiGuidance: `Guidance ${i + 1}`,
  createdAt: new Date(),
  updatedAt: new Date(),
}));

function makeCtx(user: Partial<TrpcContext["user"]> | null = null): TrpcContext {
  return {
    user: user
      ? ({
          id: 42,
          openId: "test-user",
          name: "Test Player",
          email: "t@example.com",
          loginMethod: "manus",
          role: "user",
          createdAt: new Date(),
          updatedAt: new Date(),
          lastSignedIn: new Date(),
          ...user,
        } as NonNullable<TrpcContext["user"]>)
      : null,
    req: { protocol: "https", headers: {} } as TrpcContext["req"],
    res: { clearCookie: () => {} } as unknown as TrpcContext["res"],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("stories router", () => {
  it("lists non-draft stories publicly", async () => {
    vi.mocked(db.listStories).mockResolvedValue([
      mockStory,
      { ...mockStory, id: 2, slug: "draft-story", status: "draft" as const },
      { ...mockStory, id: 3, slug: "great-escape", status: "coming_soon" as const },
    ]);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stories.list();
    expect(result).toHaveLength(2);
    expect(result.map(s => s.slug)).toEqual(["golden-acorn", "great-escape"]);
  });

  it("returns a story with its 7 ordered chapters", async () => {
    vi.mocked(db.getStoryBySlug).mockResolvedValue(mockStory);
    vi.mocked(db.getChaptersByStoryId).mockResolvedValue(mockChapters);
    const caller = appRouter.createCaller(makeCtx());
    const result = await caller.stories.get({ slug: "golden-acorn" });
    expect(result.story.title).toBe("Riki & the Golden Acorn");
    expect(result.chapters).toHaveLength(7);
    expect(result.chapters[0].chapterNumber).toBe(1);
  });

  it("rejects unknown slugs", async () => {
    vi.mocked(db.getStoryBySlug).mockResolvedValue(undefined);
    const caller = appRouter.createCaller(makeCtx());
    await expect(caller.stories.get({ slug: "nope" })).rejects.toThrow();
  });
});

describe("progress router", () => {
  it("requires auth for progress.mine", async () => {
    const caller = appRouter.createCaller(makeCtx(null));
    await expect(caller.progress.mine()).rejects.toThrow();
  });

  it("creates progress on start", async () => {
    vi.mocked(db.getStoryBySlug).mockResolvedValue(mockStory);
    const progressRow = {
      id: 1,
      userId: 42,
      storyId: 1,
      currentChapter: 1,
      completedChapters: "[]",
      completed: false,
      startedAt: new Date(),
      updatedAt: new Date(),
    };
    vi.mocked(db.ensureProgress).mockResolvedValue(progressRow);
    const caller = appRouter.createCaller(makeCtx({}));
    const result = await caller.progress.start({ storySlug: "golden-acorn" });
    expect(result?.currentChapter).toBe(1);
    expect(db.ensureProgress).toHaveBeenCalledWith(42, 1);
  });

  it("unlocks chapters via QR deep link without regressing", async () => {
    vi.mocked(db.getStoryBySlug).mockResolvedValue(mockStory);
    vi.mocked(db.getChaptersByStoryId).mockResolvedValue(mockChapters);
    vi.mocked(db.ensureProgress).mockResolvedValue({
      id: 1,
      userId: 42,
      storyId: 1,
      currentChapter: 5,
      completedChapters: "[1,2,3,4]",
      completed: false,
      startedAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(db.updateProgress).mockResolvedValue(undefined);
    const caller = appRouter.createCaller(makeCtx({}));
    await caller.progress.unlockChapter({ storySlug: "golden-acorn", chapterNumber: 3 });
    // currentChapter must stay at max(5, 3) = 5
    expect(db.updateProgress).toHaveBeenCalledWith(42, 1, { currentChapter: 5 });
  });
});

describe("chat router", () => {
  it("saves both messages and advances progress when chapter completes", async () => {
    vi.mocked(db.getStoryBySlug).mockResolvedValue(mockStory);
    vi.mocked(db.getChaptersByStoryId).mockResolvedValue(mockChapters);
    vi.mocked(db.getChatHistory).mockResolvedValue([]);
    vi.mocked(db.ensureProgress).mockResolvedValue({
      id: 1,
      userId: 42,
      storyId: 1,
      currentChapter: 1,
      completedChapters: "[]",
      completed: false,
      startedAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(db.updateProgress).mockResolvedValue({
      id: 1,
      userId: 42,
      storyId: 1,
      currentChapter: 2,
      completedChapters: "[1]",
      completed: false,
      startedAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(askRiki).mockResolvedValue({
      reply: "*chitters* You said yes! Head to Location 2!",
      chapterComplete: true,
    });

    const caller = appRouter.createCaller(makeCtx({}));
    const result = await caller.chat.send({
      storySlug: "golden-acorn",
      chapterNumber: 1,
      message: "I'll help you, Riki!",
    });

    expect(result.chapterComplete).toBe(true);
    expect(db.insertChatMessage).toHaveBeenCalledTimes(2);
    expect(db.updateProgress).toHaveBeenCalledWith(
      42,
      1,
      expect.objectContaining({ completedChapters: "[1]", currentChapter: 2, completed: false }),
    );
  });

  it("marks the story completed when all 7 chapters are done", async () => {
    vi.mocked(db.getStoryBySlug).mockResolvedValue(mockStory);
    vi.mocked(db.getChaptersByStoryId).mockResolvedValue(mockChapters);
    vi.mocked(db.getChatHistory).mockResolvedValue([]);
    vi.mocked(db.ensureProgress).mockResolvedValue({
      id: 1,
      userId: 42,
      storyId: 1,
      currentChapter: 7,
      completedChapters: "[1,2,3,4,5,6]",
      completed: false,
      startedAt: new Date(),
      updatedAt: new Date(),
    });
    vi.mocked(db.updateProgress).mockResolvedValue(undefined);
    vi.mocked(askRiki).mockResolvedValue({
      reply: "*happy dance* WE DID IT!",
      chapterComplete: true,
    });

    const caller = appRouter.createCaller(makeCtx({}));
    await caller.chat.send({
      storySlug: "golden-acorn",
      chapterNumber: 7,
      message: "We found the Golden Acorn!",
    });

    expect(db.updateProgress).toHaveBeenCalledWith(
      42,
      1,
      expect.objectContaining({ completed: true, completedChapters: "[1,2,3,4,5,6,7]" }),
    );
  });

  it("rejects chat for coming_soon stories", async () => {
    vi.mocked(db.getStoryBySlug).mockResolvedValue({
      ...mockStory,
      status: "coming_soon" as const,
    });
    const caller = appRouter.createCaller(makeCtx({}));
    await expect(
      caller.chat.send({ storySlug: "great-escape", chapterNumber: 1, message: "Hi" }),
    ).rejects.toThrow();
  });
});

describe("buildRikiSystemPrompt", () => {
  it("includes story, chapter, allowed locations, and next-location hint", () => {
    const prompt = buildRikiSystemPrompt(mockStory, mockChapters[0], mockChapters);
    expect(prompt).toContain("Riki & the Golden Acorn");
    expect(prompt).toContain('CURRENT CHAPTER 1 of 7');
    expect(prompt).toContain("Location 2");
    expect(prompt).toContain("family-friendly");
  });

  it("marks the final chapter as FINAL", () => {
    const prompt = buildRikiSystemPrompt(mockStory, mockChapters[6], mockChapters);
    expect(prompt).toContain("FINAL chapter");
  });
});
