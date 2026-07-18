import { getStoryBySlug, getChaptersByStoryId } from "../server/db";
import { askRiki } from "../server/riki";

const story = await getStoryBySlug("golden-acorn");
if (!story) throw new Error("story missing");
const chapters = await getChaptersByStoryId(story.id);
const ch1 = chapters.find(c => c.chapterNumber === 1)!;
const res = await askRiki({
  story,
  chapter: ch1,
  allChapters: chapters,
  history: [],
  userMessage: "Hi Riki! Of course I'll help you find the Golden Acorn!",
  playerName: "Kevin",
});
console.log(JSON.stringify(res, null, 2));
process.exit(0);
