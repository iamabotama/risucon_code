# Build Notes (internal working state)

## Approved design (user approved all 4 mockups, said "I love it, go for it")
- Dark anime aesthetic: deep purple #1A0B2E bg → indigo #6B46C1, yellow #FFCC00 accents, halftone manga texture, neon glow, Bangers/Baloo 2 display fonts
- Mockups live in /home/ubuntu/mockups/ (mockup_landing_page.png, mockup_story_select.png, mockup_adventure_screen.png, mockup_adventure_map.png)
- Riki mascot reference: /home/ubuntu/risucon_assets/riki_mascot.png (generated, matches official RisuCon banner: orange squirrel, indigo ninja kimono, purple sash, acorn folding fan, peace sign)

## User requirements (verbatim constraints)
- Chat labeled exactly "Talk to Riki"; How It Works exactly: Scan QR → Chat with Riki → Collect them all
- Stories verbatim: "Riki & the Golden Acorn" (playable, 7 ch), "Riki's Great Escape", "Riki Saves the Day" (coming soon)
- 7 acorns = 7 chapters = 7 QR locations; media slots for GIF/MP4 with sound (content later)
- Stories fully DB-driven, zero code changes to add stories; landing = everything at a glance + big "Start Your Adventure" CTA
- Venue map names: Vendor Halls, Panel Keep, Activity/Game rooms, LARP Meadow, Cosplay Barn, Picnic Grove, Photo Garden, Arena, White Tent, Merch Outpost, Main Entrance
- User still owes: domain name. QR codes: yes, printable sheet at /qr-codes.
- User prefers: full vibrancy, NO faded/translucent overlays on images, never lower image opacity

## Static asset URLs (uploaded, use as-is in code)
- Hero: /manus-storage/hero_riki_853256ca.png (21:9, Riki right, left 40% clean for text)
- Mascot cutout (transparent): /manus-storage/riki_mascot_4bc5f3b9.png
- Quest map art: /manus-storage/quest_map_2cdb4dbe.png (parchment map, approved mockup)
- Covers: golden-acorn=/manus-storage/cover_golden_acorn_d06d33e5.png, great-escape=/manus-storage/cover_great_escape_7e467a1a.png, saves-the-day=/manus-storage/cover_saves_day_c45edbd0.png
- Chapter scenes (already set in DB chapters.mediaUrl):
  ch1=/manus-storage/scene_ch1_photo_garden_ea3ff9d6.png
  ch2=/manus-storage/scene_ch2_cosplay_barn_894bcc10.png
  ch3=/manus-storage/scene_ch3_panel_keep_51a72af0.png
  ch4=/manus-storage/scene_ch4_vendor_halls_68ce8fc5.png
  ch5=/manus-storage/scene_ch5_artists_alley_a764fc28.png
  ch6=/manus-storage/scene_ch6_white_tent_259f1135.png
  ch7=/manus-storage/scene_ch7_celebration_5f880311.png

## Backend state (DONE)
- Schema: stories, chapters, game_progress, chat_messages (created in DB; note completedChapters has NO sql default — set "[]" in app code; TiDB rejects TEXT defaults)
- Seeded via scripts/seed-stories.mjs (idempotent; full Golden Acorn 7-chapter content + aiGuidance per chapter; 2 coming_soon stubs). Note: script hangs after "Done." — needs process.exit(0), already killed manually.
- server/riki.ts: buildRikiSystemPrompt + askRiki (invokeLLM, JSON schema {reply, chapterComplete})
- server/routers.ts: stories.list/get(slug), progress.mine/start/unlockChapter, chat.history/send (send saves both messages, advances progress when chapterComplete, sets completed when all 7 done)
- QR deep link plan: /adventure/:storySlug/:chapterNumber routes (QR points there)

## Frontend state
- Routes wired in App.tsx: / (Home), /adventures (Stories), /adventure/:storySlug, /adventure/:storySlug/:chapterNumber, /map (QuestMap), /qr-codes (QRCodes) — PAGES NOT YET CREATED (TS errors until created)
- index.html: fonts added (Bangers, Baloo 2, Nunito), title/description set
- ThemeProvider defaultTheme="dark"
- index.css: dark palette patch FAILED to apply (existing .dark block differs) — must re-read index.css .dark block and re-apply custom styles (halftone, glow, animations, btn-press, print styles)

## Remaining
- DONE: index.css theme, GameNav, Home, Stories, Adventure, QuestMap, QRCodes (qrcode.react installed), 12 vitest tests pass, 0 TS errors
- Screenshots verified: landing/adventures/map/qr-codes/briefing all render correctly with dark anime theme; quest map art shows correct venue areas + 7 markers; hero uses transparent mascot cutout (hero_riki_853256ca.png 21:9 was generated but mascot cutout looks better; hero art unused so far)
- Note: I am logged in as owner (kevinvf) in preview, so auth flows show signed-in state
- Remaining: live chat test with Riki (chapter screen), mark todo.md items [x], single checkpoint, deliver. Domain still unknown; QR page uses window.location.origin so QRs auto-update when published/custom domain bound.
