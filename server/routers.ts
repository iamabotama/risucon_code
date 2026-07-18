import { COOKIE_NAME } from "@shared/const";
import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { protectedProcedure, publicProcedure, router } from "./_core/trpc";
import * as db from "./db";
import { askRiki } from "./riki";
import { parseCompletedChapters } from "../shared/progress";

export const appRouter = router({
    // if you need to use socket.io, read and register route in server/_core/index.ts, all api should start with '/api/' so that the gateway can route correctly
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return {
        success: true,
      } as const;
    }),
  }),

  stories: router({
    /** Public story library — cards for the story selection screen. */
    list: publicProcedure.query(async () => {
      const all = await db.listStories();
      return all.filter(s => s.status !== "draft");
    }),
    /** Full story detail with ordered chapters (public: content only). */
    get: publicProcedure
      .input(z.object({ slug: z.string() }))
      .query(async ({ input }) => {
        const story = await db.getStoryBySlug(input.slug);
        if (!story || story.status === "draft") {
          throw new TRPCError({ code: "NOT_FOUND", message: "Story not found" });
        }
        const chapterRows = await db.getChaptersByStoryId(story.id);
        return { story, chapters: chapterRows };
      }),
  }),

  progress: router({
    /** All progress rows for the signed-in player (dashboard + library badges). */
    mine: protectedProcedure.query(({ ctx }) => db.listUserProgress(ctx.user.id)),
    /** Progress for one story; creates the row on first play. */
    start: protectedProcedure
      .input(z.object({ storySlug: z.string() }))
      .mutation(async ({ ctx, input }) => {
        const story = await db.getStoryBySlug(input.storySlug);
        if (!story || story.status !== "playable") {
          throw new TRPCError({ code: "NOT_FOUND", message: "Story not playable" });
        }
        const progress = await db.ensureProgress(ctx.user.id, story.id);
        return progress;
      }),
    /** Unlock a chapter via QR deep-link (?location=xxx) or natural progression. */
    unlockChapter: protectedProcedure
      .input(z.object({ storySlug: z.string(), chapterNumber: z.number().int().min(1) }))
      .mutation(async ({ ctx, input }) => {
        const story = await db.getStoryBySlug(input.storySlug);
        if (!story) throw new TRPCError({ code: "NOT_FOUND" });
        const chapterRows = await db.getChaptersByStoryId(story.id);
        if (!chapterRows.some(c => c.chapterNumber === input.chapterNumber)) {
          throw new TRPCError({ code: "NOT_FOUND", message: "Chapter not found" });
        }
        const progress = await db.ensureProgress(ctx.user.id, story.id);
        if (!progress) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR" });
        const current = Math.max(progress.currentChapter, input.chapterNumber);
        return db.updateProgress(ctx.user.id, story.id, { currentChapter: current });
      }),
  }),

  chat: router({
    history: protectedProcedure
      .input(z.object({ storySlug: z.string(), chapterNumber: z.number().int().min(1) }))
      .query(async ({ ctx, input }) => {
        const story = await db.getStoryBySlug(input.storySlug);
        if (!story) throw new TRPCError({ code: "NOT_FOUND" });
        return db.getChatHistory(ctx.user.id, story.id, input.chapterNumber);
      }),
    /** "Talk to Riki" — the core AI gameplay loop. */
    send: protectedProcedure
      .input(
        z.object({
          storySlug: z.string(),
          chapterNumber: z.number().int().min(1),
          message: z.string().min(1).max(1000),
        }),
      )
      .mutation(async ({ ctx, input }) => {
        const story = await db.getStoryBySlug(input.storySlug);
        if (!story || story.status !== "playable") {
          throw new TRPCError({ code: "NOT_FOUND", message: "Story not playable" });
        }
        const chapterRows = await db.getChaptersByStoryId(story.id);
        const chapter = chapterRows.find(c => c.chapterNumber === input.chapterNumber);
        if (!chapter) throw new TRPCError({ code: "NOT_FOUND", message: "Chapter not found" });

        const history = await db.getChatHistory(ctx.user.id, story.id, input.chapterNumber);

        await db.insertChatMessage({
          userId: ctx.user.id,
          storyId: story.id,
          chapterNumber: input.chapterNumber,
          role: "user",
          content: input.message,
        });

        const result = await askRiki({
          story,
          chapter,
          allChapters: chapterRows,
          history,
          userMessage: input.message,
          playerName: ctx.user.name,
        });

        await db.insertChatMessage({
          userId: ctx.user.id,
          storyId: story.id,
          chapterNumber: input.chapterNumber,
          role: "assistant",
          content: result.reply,
        });

        // Advance progress when the chapter beat is complete
        let progress = await db.ensureProgress(ctx.user.id, story.id);
        if (result.chapterComplete && progress) {
          const completed: number[] = parseCompletedChapters(progress.completedChapters);
          if (!completed.includes(input.chapterNumber)) completed.push(input.chapterNumber);
          const allDone = chapterRows.every(c => completed.includes(c.chapterNumber));
          const nextChapter = Math.min(
            Math.max(progress.currentChapter, input.chapterNumber + 1),
            chapterRows.length,
          );
          progress = await db.updateProgress(ctx.user.id, story.id, {
            completedChapters: JSON.stringify(completed.sort((a, b) => a - b)),
            currentChapter: nextChapter,
            completed: allDone,
          });
        }

        return { reply: result.reply, chapterComplete: result.chapterComplete, progress };
      }),
  }),
});

export type AppRouter = typeof appRouter;
