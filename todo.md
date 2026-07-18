# RisuCon Squirrel Quest — Project TODO

## Database & Backend
- [x] Schema: stories, chapters, game_progress, chat_messages tables (content-driven, zero-code story additions)
- [x] Seed script: "Riki & the Golden Acorn" (7 chapters, full text, per-chapter AI prompts, location hints), "Riki's Great Escape" + "Riki Saves the Day" as Coming Soon stubs
- [x] tRPC routers: stories.list, stories.get, progress.mine/start/unlockChapter, chat.send (LLM-powered Riki), chat.history
- [x] LLM integration: Riki in-character system prompt per chapter, family-friendly, short responses, location hints (live smoke-tested)
- [x] QR deep-link handling: /adventure/:storySlug/:chapterNumber unlocks the matching chapter (validated + clamped)

## Frontend Pages
- [x] Global theme: dark anime aesthetic (#1A0B2E → #6B46C1, #FFCC00 accents), halftone manga texture, neon glow, anime display fonts, micro-animations
- [x] Landing page: hero with Riki, "Start Your Adventure" CTA, story preview cards (3 verbatim titles), "How It Works" strip (Scan QR → Chat with Riki → Collect them all), quest map teaser
- [x] Story library page: scalable adventure cards from DB, Golden Acorn playable, others Coming Soon (grayed)
- [x] Adventure gameplay page: chapter title, 7-acorn progress tracker, media slot (GIF/MP4 with audio), narrative card, "Talk to Riki" chat
- [x] Quest map page: parchment adventure map with exact venue names (Vendor Halls, Panel Keep, Activity/Game rooms, LARP Meadow, Cosplay Barn, Picnic Grove, Photo Garden, Arena, White Tent, Merch Outpost, Main Entrance) + acorn markers
- [x] Auth: sign in/up via built-in OAuth, progress saved per user; guest prompt to sign in
- [x] Celebration screen when all 7 acorns collected
- [x] Onboarding/briefing moment when starting an adventure

## Assets
- [x] Riki mascot art + chapter scene images uploaded to static asset storage
- [x] Quest map artwork (approved mockup style) as map page centerpiece
- [x] Printable QR code sheet for 7 locations (print-ready at /qr-codes)

## QA
- [x] Vitest coverage for story/progress/chat routers (12 tests passing)
- [x] End-to-end flow verification: full signed-in API run (auth → stories.list → progress.start → QR unlock → live chat.send through all 7 chapters → progress completed=true, history persisted, invalid chapter rejected) via scripts/e2e-flow.mts
- [x] Mobile responsive check (375px viewport verified on /, /adventures, /adventure/golden-acorn/1, /map, /qr-codes)
- [x] Independent debug review: hardened QR param validation, safe JSON parsing, chat gating

## TBD / Future Ideas
- [ ] Real animated GIF/MP4 clips with voice for each chapter (media slots are ready; content to be supplied later)
- [ ] Full content for "Riki's Great Escape" and "Riki Saves the Day"
- [ ] Admin UI for editing stories in the browser (currently via database)
- [ ] Shareable celebration image generation
- [ ] Custom domain binding (awaiting domain name from user)
