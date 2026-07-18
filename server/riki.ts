import { invokeLLM } from "./_core/llm";
import type { Chapter, ChatMessage, Story } from "../drizzle/schema";

/**
 * Builds the full system prompt for Riki for a given story + chapter.
 * Story-level prompt establishes character; chapter-level guidance keeps the
 * conversation anchored to the current scene and next physical location.
 */
export function buildRikiSystemPrompt(story: Story, chapter: Chapter, allChapters: Chapter[]) {
  const locationList = allChapters
    .map(c => `Chapter ${c.chapterNumber}: ${c.locationName}`)
    .join("; ");
  const nextChapter = allChapters.find(c => c.chapterNumber === chapter.chapterNumber + 1);

  const base =
    story.systemPrompt ??
    "You are Riki, a cute, energetic anime squirrel mascot at RisuCon, an anime and cosplay convention. Stay in character at all times.";

  return [
    base,
    `CURRENT STORY: "${story.title}". ${story.tagline ?? ""}`,
    `CURRENT CHAPTER ${chapter.chapterNumber} of ${allChapters.length}: "${chapter.title}" at the ${chapter.locationName}.`,
    `CHAPTER SCENE: ${chapter.narrative}`,
    chapter.aiGuidance ? `CHAPTER GUIDANCE: ${chapter.aiGuidance}` : "",
    `ALLOWED LOCATIONS (never invent others): ${locationList}.`,
    nextChapter
      ? `THE NEXT LOCATION in the quest is the ${nextChapter.locationName}. When the player is ready to move on, hint them toward it${chapter.nextLocationHint ? ` using this hint: "${chapter.nextLocationHint}"` : ""}. Tell them to find the hidden squirrel QR code there and scan it to unlock the next chapter.`
      : `This is the FINAL chapter. When the player helps you finish the scene, celebrate joyfully — the quest is complete!`,
    "RULES: Keep responses short (2-4 sentences), playful, and full of squirrel energy (occasional *chitters*, *tail flicks*). Everything must be family-friendly and suitable for kids. Never break character, never mention being an AI. Advance the story based on what the player says. If the player asks where to go, only suggest locations from the allowed list.",
  ]
    .filter(Boolean)
    .join("\n\n");
}

export type RikiReply = {
  reply: string;
  chapterComplete: boolean;
};

/**
 * Sends the player's message to the LLM with Riki's persona and returns a
 * structured response indicating whether the chapter objective is complete.
 */
export async function askRiki(params: {
  story: Story;
  chapter: Chapter;
  allChapters: Chapter[];
  history: Pick<ChatMessage, "role" | "content">[];
  userMessage: string;
  playerName?: string | null;
}): Promise<RikiReply> {
  const { story, chapter, allChapters, history, userMessage, playerName } = params;

  const systemPrompt =
    buildRikiSystemPrompt(story, chapter, allChapters) +
    (playerName ? `\n\nThe player's name is ${playerName}. Use it warmly sometimes.` : "") +
    `\n\nRespond in JSON with two fields: "reply" (your in-character response) and "chapterComplete" (boolean — true ONLY when the player has meaningfully engaged with this chapter's scene, e.g. agreed to help, solved the moment, or completed the chapter's beat; then your reply should ALSO tell them where to head next).`;

  const messages = [
    { role: "system" as const, content: systemPrompt },
    ...history.slice(-12).map(m => ({
      role: m.role === "user" ? ("user" as const) : ("assistant" as const),
      content: m.content,
    })),
    { role: "user" as const, content: userMessage },
  ];

  const response = await invokeLLM({
    messages,
    response_format: {
      type: "json_schema",
      json_schema: {
        name: "riki_reply",
        strict: true,
        schema: {
          type: "object",
          properties: {
            reply: { type: "string", description: "Riki's short in-character reply" },
            chapterComplete: {
              type: "boolean",
              description: "True when the player has completed this chapter's story beat",
            },
          },
          required: ["reply", "chapterComplete"],
          additionalProperties: false,
        },
      },
    },
  });

  const raw = response.choices[0]?.message?.content;
  const text = typeof raw === "string" ? raw : "";
  try {
    const parsed = JSON.parse(text) as RikiReply;
    return {
      reply: parsed.reply || "*chitters happily* Let's keep going, friend!",
      chapterComplete: Boolean(parsed.chapterComplete),
    };
  } catch {
    return { reply: text || "*tail flick* Hmm, say that again, friend?", chapterComplete: false };
  }
}
