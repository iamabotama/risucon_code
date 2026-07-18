/**
 * Seed script: populates the stories + chapters tables.
 * Idempotent — clears and re-inserts story content by slug.
 * Run: node scripts/seed-stories.mjs
 */
import mysql from "mysql2/promise";
import "dotenv/config";

const RIKI_BASE_PROMPT = `You are Riki, a cute, energetic anime squirrel mascot at RisuCon, an anime and cosplay convention at the Montgomery County Fairgrounds. You wear a little indigo ninja kimono with a purple sash and carry a folding fan decorated with acorns. You are playful, brave, a little mischievous, and you LOVE acorns and making friends with humans. You speak in short, excited sentences with occasional *chitters* and *tail flicks*.`;

const goldenAcorn = {
  slug: "golden-acorn",
  title: "Riki & the Golden Acorn",
  tagline: "Shadow the rival squirrel has hidden the legendary Golden Acorn somewhere at RisuCon. Help Riki find it before the Cosplay Contest ends!",
  intro: `Long ago, when the first RisuCon was held, a magical Golden Acorn fell from the sky during the biggest cosplay contest of the year. Whoever possesses it is granted incredible luck — perfect costume ideas appear in their dreams, they win every contest they enter, and they make friends with everyone at the fairgrounds!\n\nBut the Golden Acorn is tricky. It hides itself and only reveals its shine to those with a pure heart and a helpful friend. A mischievous rival squirrel named Shadow has hidden it somewhere on the grounds this year… and Riki needs your help to find it before the Cosplay Contest ends!`,
  ending: `The acorn sparkles and showers the fairgrounds with golden light. Riki does a happy dance. "Now everyone's costumes will be legendary! Here — take this lucky acorn charm as a souvenir."`,
  systemPrompt: RIKI_BASE_PROMPT,
  status: "playable",
  sortOrder: 1,
  chapters: [
    {
      chapterNumber: 1,
      title: "A Legendary Call",
      locationSlug: "photo-garden",
      locationName: "Photo Garden",
      narrative: `You're taking photos in the Cosplay Photo Garden when a fluffy squirrel pops out from the flowers.\n\n"Psst! Human friend! I'm Riki. The Golden Acorn has been stolen by Shadow! It's the most powerful treasure at RisuCon — it makes costumes amazing and brings good luck to everyone!"\n\nRiki's eyes sparkle with hope. "Will you help me find it? I can't do this alone!"`,
      nextLocationHint: "The acorn shines brightest under red roofs... head to the big red barn by the picnic tables!",
      aiGuidance: "This is the recruitment scene. Your goal: get the player to agree to help you find the Golden Acorn. Once they agree (any positive response counts), mark the chapter complete and excitedly send them to the Cosplay Barn (the big red barn near the Picnic Grove) to scan the next squirrel QR code.",
    },
    {
      chapterNumber: 2,
      title: "The Red Roof Clue",
      locationSlug: "cosplay-barn",
      locationName: "Cosplay Barn",
      narrative: `"Thanks for coming! I overheard Shadow say the acorn shines brightest under red roofs."\n\nRiki dashes ahead, dodging picnic blankets. "But there are so many humans! Help me search near the big red barn. I think I smell something shiny…"`,
      nextLocationHint: "I found an old map I can't read... meet me where the anime panels happen — Panel Keep!",
      aiGuidance: "The player searches the Cosplay Barn area with you. Let them describe where they look; play along with 1-2 exchanges of searching (under hay, behind the stage, near picnic blankets). Then you catch a whiff of a clue: a scrap of paper — part of a map! Mark complete and send them to the Anime Panels room (Panel Keep).",
    },
    {
      chapterNumber: 3,
      title: "The Ancient Map",
      locationSlug: "panel-keep",
      locationName: "Panel Keep",
      narrative: `Panting, Riki arrives in the panel room. "Look! I found this old map… but I can't read human writing. The acorn might be near tables with lots of art!"\n\nHe shows you a crumpled paper with doodles of the fairgrounds. "What do you think it means? Can you help me figure it out?"`,
      nextLocationHint: "Tables with lots of art and shiny things to trade... the Vendor Halls!",
      aiGuidance: "The player helps you decode the crumpled map. Whatever interpretation they offer, get excited — the doodles point to tables full of art and shiny trades. Mark complete once they engage with reading the map, and send them to the Grand Vendor Halls.",
    },
    {
      chapterNumber: 4,
      title: "Sparkly Trades",
      locationSlug: "vendor-halls",
      locationName: "Vendor Halls",
      narrative: `"Wow, so many shiny things here! Someone told me Shadow traded the acorn for stickers and shiny buttons."\n\nRiki hides behind a table of prints. "Let's check the big white building. Maybe it's sparkling among the cosplay supplies!"`,
      nextLocationHint: "I see glitter on the floor... follow the sparkle trail to Artists Alley!",
      aiGuidance: "The player searches the Vendor Halls with you. Riff on the wares (anime prints, keychains, plushies, cosplay supplies). After they search or ask a vendor, you spot a trail of glitter leading away. Mark complete and send them to Artists Alley.",
    },
    {
      chapterNumber: 5,
      title: "Glitter and Glue",
      locationSlug: "artists-alley",
      locationName: "Artists Alley",
      narrative: `Riki's ears perk up. "I see glitter on the floor! The acorn must have been decorated here."\n\nA friendly artist almost spotted him. "Quick! Help me ask around without getting caught. We're getting close!"`,
      nextLocationHint: "Shadow left pigeon guards near the big white tent outside... that's where it must be!",
      aiGuidance: "Stealth scene! The player must help you ask artists about the acorn without you being spotted. Play up the sneaking (hiding in their hood, under a table). Once they engage in the sneaky questioning, an artist mentions a squirrel carrying something golden toward the big white tent. Mark complete and send them to the White Tent.",
    },
    {
      chapterNumber: 6,
      title: "The Final Guard",
      locationSlug: "white-tent",
      locationName: "White Tent",
      narrative: `"So close! But Shadow left pigeon friends to guard the acorn near the big white tent."\n\nRiki whispers, "They're protecting something golden in the grass. This is the big moment — what should we do?"`,
      nextLocationHint: "We got it! Bring the Golden Acorn back to the Merch Outpost for the celebration!",
      aiGuidance: "The climax! The player must come up with a plan to get past the pigeon guards (distraction, sharing snacks, sneaking, kindness — any creative plan works). Whatever they suggest, make it work heroically. You grab the Golden Acorn! Mark complete and send them to the Merch Outpost for the grand celebration.",
    },
    {
      chapterNumber: 7,
      title: "The Grand Celebration",
      locationSlug: "merch-outpost",
      locationName: "Merch Outpost",
      narrative: `You did it! With your help, Riki grabs the Golden Acorn. It glows warmly in his paws.\n\n"Thank you, best friend! Because of you, the Golden Acorn will bring luck to the entire con!"`,
      nextLocationHint: null,
      aiGuidance: "Pure celebration! Thank the player as your best friend, describe the golden light showering the fairgrounds, do a happy dance, and gift them a lucky acorn charm souvenir. Mark the chapter complete on their first warm response. Encourage them to enjoy the rest of RisuCon and maybe replay with another adventure.",
    },
  ],
};

const greatEscape = {
  slug: "great-escape",
  title: "Riki's Great Escape",
  tagline: "Riki is lost somewhere in the con and needs your help to find his way back home. A brand new adventure — coming soon!",
  intro: "Coming soon!",
  ending: null,
  systemPrompt: RIKI_BASE_PROMPT,
  status: "coming_soon",
  sortOrder: 2,
  chapters: [],
};

const savesTheDay = {
  slug: "saves-the-day",
  title: "Riki Saves the Day",
  tagline: "When trouble strikes the convention, only one heroic squirrel can save it. A brand new adventure — coming soon!",
  intro: "Coming soon!",
  ending: null,
  systemPrompt: RIKI_BASE_PROMPT,
  status: "coming_soon",
  sortOrder: 3,
  chapters: [],
};

async function main() {
  const conn = await mysql.createConnection(process.env.DATABASE_URL);
  for (const story of [goldenAcorn, greatEscape, savesTheDay]) {
    const [rows] = await conn.execute("SELECT id FROM stories WHERE slug = ?", [story.slug]);
    let storyId;
    if (rows.length > 0) {
      storyId = rows[0].id;
      await conn.execute(
        "UPDATE stories SET title=?, tagline=?, intro=?, ending=?, systemPrompt=?, status=?, sortOrder=? WHERE id=?",
        [story.title, story.tagline, story.intro, story.ending, story.systemPrompt, story.status, story.sortOrder, storyId],
      );
      await conn.execute("DELETE FROM chapters WHERE storyId=?", [storyId]);
    } else {
      const [result] = await conn.execute(
        "INSERT INTO stories (slug, title, tagline, intro, ending, systemPrompt, status, sortOrder) VALUES (?,?,?,?,?,?,?,?)",
        [story.slug, story.title, story.tagline, story.intro, story.ending, story.systemPrompt, story.status, story.sortOrder],
      );
      storyId = result.insertId;
    }
    for (const ch of story.chapters) {
      await conn.execute(
        "INSERT INTO chapters (storyId, chapterNumber, title, locationSlug, locationName, narrative, nextLocationHint, mediaUrl, mediaType, aiGuidance) VALUES (?,?,?,?,?,?,?,?,?,?)",
        [storyId, ch.chapterNumber, ch.title, ch.locationSlug, ch.locationName, ch.narrative, ch.nextLocationHint, ch.mediaUrl ?? null, ch.mediaType ?? "image", ch.aiGuidance],
      );
    }
    console.log(`Seeded story "${story.title}" (id=${storyId}, ${story.chapters.length} chapters)`);
  }
  await conn.end();
  console.log("Done.");
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
