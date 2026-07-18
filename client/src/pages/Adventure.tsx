import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams, useLocation } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { startLogin } from "@/const";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import GameNav from "@/components/GameNav";
import { ASSETS } from "@/lib/assets";
import { Streamdown } from "streamdown";
import { parseCompletedChapters } from "@shared/progress";
import {
  ChevronLeft,
  ChevronRight,
  Send,
  Loader2,
  Sparkles,
  MapPin,
  PartyPopper,
  Lock,
} from "lucide-react";
import { toast } from "sonner";

/** Acorn progress tracker: 7 acorns tied to 7 chapters. */
function AcornTracker({
  total,
  completed,
  current,
  onSelect,
  unlockedMax,
}: {
  total: number;
  completed: number[];
  current: number;
  onSelect: (n: number) => void;
  unlockedMax: number;
}) {
  return (
    <div className="flex items-center justify-center gap-1.5 sm:gap-2.5 flex-wrap">
      {Array.from({ length: total }, (_, i) => {
        const n = i + 1;
        const done = completed.includes(n);
        const unlocked = n <= unlockedMax;
        return (
          <button
            key={n}
            onClick={() => (unlocked ? onSelect(n) : toast("Scan the QR code at that location to unlock this chapter!"))}
            aria-label={`Chapter ${n}${done ? " (acorn collected)" : unlocked ? "" : " (locked)"}`}
            className={`relative flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full border-2 font-display text-base transition-transform duration-150 btn-press ${
              n === current
                ? "border-primary bg-primary/20 glow-yellow scale-110"
                : done
                  ? "border-primary/60 bg-primary/10"
                  : unlocked
                    ? "border-secondary bg-secondary/20"
                    : "border-border bg-muted/40 opacity-50"
            }`}
          >
            {done ? (
              <span className="text-lg animate-acorn-pop">🌰</span>
            ) : unlocked ? (
              <span className="text-foreground">{n}</span>
            ) : (
              <Lock className="h-3.5 w-3.5 text-muted-foreground" />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Media slot: renders image/GIF or MP4 video (with sound) per chapter. */
function ChapterMedia({ url, type, title }: { url: string | null; type: string | null; title: string }) {
  if (!url) return null;
  if (type === "video") {
    return (
      <video
        key={url}
        src={url}
        controls
        playsInline
        className="w-full rounded-xl border-2 border-secondary/60"
      />
    );
  }
  return (
    <img
      key={url}
      src={url}
      alt={title}
      className="w-full rounded-xl border-2 border-secondary/60 object-cover"
    />
  );
}

type ChatMsg = { role: "user" | "assistant"; content: string };

/**
 * Adventure page: briefing → chapters with media + narrative + Talk to Riki chat.
 * Route: /adventure/:storySlug and /adventure/:storySlug/:chapterNumber (QR deep link).
 */
export default function Adventure() {
  const params = useParams<{ storySlug: string; chapterNumber?: string }>();
  const [, navigate] = useLocation();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const utils = trpc.useUtils();

  const storySlug = params.storySlug;
  const parsedQr = params.chapterNumber ? parseInt(params.chapterNumber, 10) : NaN;
  const qrChapter = Number.isFinite(parsedQr) && parsedQr >= 1 && parsedQr <= 20 ? parsedQr : null;

  const { data, isLoading, error } = trpc.stories.get.useQuery({ slug: storySlug });
  const { data: progressRows } = trpc.progress.mine.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const startMutation = trpc.progress.start.useMutation({
    onSuccess: () => utils.progress.mine.invalidate(),
  });
  const unlockMutation = trpc.progress.unlockChapter.useMutation({
    onSuccess: () => utils.progress.mine.invalidate(),
  });

  const story = data?.story;
  const chapters = useMemo(() => data?.chapters ?? [], [data?.chapters]);
  const progress = progressRows?.find(p => p.storyId === story?.id);
  const completed: number[] = useMemo(
    () => parseCompletedChapters(progress?.completedChapters),
    [progress],
  );
  const unlockedMax = progress?.currentChapter ?? 1;

  // Screen state: briefing (intro) vs playing a chapter
  const [screen, setScreen] = useState<"briefing" | "chapter">(qrChapter ? "chapter" : "briefing");
  const [chapterNum, setChapterNum] = useState<number>(qrChapter ?? 1);
  const [showCelebration, setShowCelebration] = useState(false);

  // Chat state
  const [chatLog, setChatLog] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const chatEndRef = useRef<HTMLDivElement>(null);

  const chapter = chapters.find(c => c.chapterNumber === chapterNum);

  const { data: history } = trpc.chat.history.useQuery(
    { storySlug, chapterNumber: chapterNum },
    { enabled: isAuthenticated && screen === "chapter" && !!chapter },
  );

  useEffect(() => {
    if (history) {
      setChatLog(history.map(m => ({ role: m.role, content: m.content })));
    }
  }, [history]);

  // QR deep link: unlock the chapter once signed in
  useEffect(() => {
    if (qrChapter && isAuthenticated && story && story.status === "playable" && chapters.length) {
      const clamped = Math.min(qrChapter, chapters.length);
      unlockMutation.mutate({ storySlug, chapterNumber: clamped });
      setChapterNum(clamped);
      setScreen("chapter");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [qrChapter, isAuthenticated, story?.id, chapters.length, storySlug]);

  const sendMutation = trpc.chat.send.useMutation({
    onSuccess: res => {
      setChatLog(prev => [...prev, { role: "assistant", content: res.reply }]);
      if (res.chapterComplete) {
        utils.progress.mine.invalidate();
        const isFinal = chapterNum === chapters.length;
        if (isFinal) {
          setShowCelebration(true);
        } else {
          toast.success(`Acorn collected! Chapter ${chapterNum} complete! 🌰`, {
            description: "Follow Riki's hint to the next location and scan the squirrel QR code!",
          });
        }
      }
    },
    onError: () => {
      setChatLog(prev => prev.slice(0, -1));
      toast.error("Riki scampered off for a second — try again!");
    },
  });

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatLog, sendMutation.isPending]);

  const handleSend = () => {
    const msg = input.trim();
    if (!msg || sendMutation.isPending || unlockMutation.isPending) return;
    setChatLog(prev => [...prev, { role: "user", content: msg }]);
    setInput("");
    sendMutation.mutate({ storySlug, chapterNumber: chapterNum, message: msg });
  };

  // ---------- Loading / error / gating states ----------
  if (isLoading || authLoading) {
    return (
      <div className="min-h-screen bg-background">
        <GameNav />
        <div className="container py-10 space-y-4 max-w-3xl">
          <Skeleton className="h-10 w-2/3" />
          <Skeleton className="h-64 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (error || !story) {
    return (
      <div className="min-h-screen bg-background">
        <GameNav />
        <div className="container py-20 text-center">
          <h1 className="font-display text-3xl mb-4">Adventure not found!</h1>
          <Link href="/adventures">
            <Button className="font-heading font-bold">Back to Adventures</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (story.status !== "playable") {
    return (
      <div className="min-h-screen bg-background">
        <GameNav />
        <div className="container py-20 text-center max-w-lg">
          <img src={ASSETS.mascot} alt="Riki" className="w-40 mx-auto animate-float mb-6" />
          <h1 className="font-display text-3xl mb-3">{story.title}</h1>
          <p className="text-muted-foreground font-heading mb-6">
            This adventure is still being written — Riki is busy gathering acorns for it. Check
            back soon!
          </p>
          <Link href="/adventures">
            <Button className="font-heading font-bold">Back to Adventures</Button>
          </Link>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-background">
        <GameNav />
        <div className="relative overflow-hidden">
          <div className="absolute inset-0 halftone opacity-60" aria-hidden />
          <div className="container relative py-16 text-center max-w-lg">
            <img src={ASSETS.mascot} alt="Riki" className="w-44 mx-auto animate-float mb-6" />
            <h1 className="font-display text-4xl mb-3">
              JOIN THE <span className="text-primary text-glow-yellow">QUEST!</span>
            </h1>
            <p className="text-muted-foreground font-heading text-lg mb-8">
              Sign in to save your acorns, chat with Riki, and track your progress across the
              fairgrounds. It only takes a moment!
            </p>
            <Button
              size="lg"
              onClick={() => startLogin()}
              className="h-14 px-10 text-lg font-heading font-extrabold btn-press glow-yellow rounded-xl"
            >
              Sign In & Play
            </Button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Celebration overlay ----------
  if (showCelebration) {
    return (
      <div className="min-h-screen bg-background">
        <GameNav />
        <div className="relative overflow-hidden">
          <div className="absolute inset-0 speedlines opacity-60" aria-hidden />
          <div className="container relative py-12 text-center max-w-2xl animate-fade-up">
            <PartyPopper className="h-10 w-10 text-primary mx-auto mb-4 animate-sparkle" />
            <h1 className="font-display text-4xl md:text-5xl mb-4">
              QUEST <span className="text-primary text-glow-yellow">COMPLETE!</span>
            </h1>
            <div className="flex justify-center gap-1 text-3xl mb-6">
              {Array.from({ length: chapters.length }, (_, i) => (
                <span key={i} className="animate-acorn-pop" style={{ animationDelay: `${i * 120}ms` }}>
                  🌰
                </span>
              ))}
            </div>
            <img
              src={chapters[chapters.length - 1]?.mediaUrl ?? ASSETS.mascot}
              alt="Celebration"
              className="rounded-2xl border-2 border-primary/50 glow-yellow mb-6 w-full"
            />
            {story.ending && (
              <p className="text-lg text-foreground font-heading whitespace-pre-line mb-8">
                {story.ending}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              <Link href="/adventures">
                <Button size="lg" className="font-heading font-extrabold btn-press glow-yellow">
                  More Adventures
                </Button>
              </Link>
              <Button
                size="lg"
                variant="outline"
                className="font-heading font-bold btn-press bg-secondary/20"
                onClick={() => setShowCelebration(false)}
              >
                Back to the Story
              </Button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Briefing screen ----------
  if (screen === "briefing") {
    return (
      <div className="min-h-screen bg-background">
        <GameNav />
        <div className="relative overflow-hidden">
          <div className="absolute inset-0 halftone opacity-50" aria-hidden />
          <div className="container relative py-10 max-w-3xl animate-fade-up">
            <Badge className="mb-4 bg-secondary text-secondary-foreground font-heading font-bold">
              <Sparkles className="h-3.5 w-3.5 mr-1" /> The Legend
            </Badge>
            <h1 className="font-display text-4xl md:text-5xl mb-5">{story.title}</h1>
            <img
              src={story.coverImageUrl ?? ASSETS.covers[story.slug]}
              alt={story.title}
              className="rounded-2xl border-2 border-secondary/60 glow-purple mb-6 w-full"
            />
            <p className="text-lg text-foreground/90 font-heading whitespace-pre-line leading-relaxed">
              {story.intro}
            </p>

            <Card className="mt-8 bg-card/80 border-primary/40">
              <CardContent className="py-5">
                <h2 className="font-display text-xl mb-2 text-primary">HOW TO PLAY</h2>
                <p className="text-muted-foreground font-heading">
                  Seven squirrels are hiding at real locations around the fairgrounds. Find one,
                  scan its QR code, and that chapter unlocks right here. Chat with Riki in each
                  chapter to move the story forward — he'll tell you where to search next. Collect
                  all 7 golden acorns to finish the quest!
                </p>
              </CardContent>
            </Card>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button
                size="lg"
                className="h-14 px-8 text-lg font-heading font-extrabold btn-press glow-yellow rounded-xl"
                onClick={() => {
                  startMutation.mutate({ storySlug });
                  setChapterNum(Math.min(unlockedMax, chapters.length) || 1);
                  setScreen("chapter");
                }}
              >
                {completed.length > 0 ? "CONTINUE THE QUEST" : "BEGIN THE QUEST"}
                <ChevronRight className="h-5 w-5" />
              </Button>
              <Link href="/map">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-14 px-6 text-lg font-heading font-bold btn-press rounded-xl bg-secondary/20"
                >
                  <MapPin className="h-5 w-5 mr-1.5" /> Quest Map
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Chapter screen ----------
  if (!chapter) {
    return (
      <div className="min-h-screen bg-background">
        <GameNav />
        <div className="container py-20 text-center">
          <h1 className="font-display text-3xl mb-4">Chapter not found!</h1>
          <Button className="font-heading font-bold" onClick={() => setScreen("briefing")}>
            Back to the Legend
          </Button>
        </div>
      </div>
    );
  }

  const chapterUnlocked = chapter.chapterNumber <= unlockedMax;

  return (
    <div className="min-h-screen bg-background">
      <GameNav />

      <div className="container py-6 md:py-8 max-w-3xl">
        {/* header row */}
        <div className="flex items-center justify-between gap-2 mb-4">
          <Button
            variant="ghost"
            size="sm"
            className="font-heading font-bold text-muted-foreground"
            onClick={() => setScreen("briefing")}
          >
            <ChevronLeft className="h-4 w-4" /> The Legend
          </Button>
          <Badge variant="outline" className="font-heading font-bold border-secondary">
            {story.title}
          </Badge>
        </div>

        {/* acorn tracker */}
        <AcornTracker
          total={chapters.length}
          completed={completed}
          current={chapterNum}
          unlockedMax={unlockedMax}
          onSelect={n => {
            setChapterNum(n);
            navigate(`/adventure/${storySlug}/${n}`, { replace: true });
          }}
        />

        {/* chapter title */}
        <div className="text-center mt-6 mb-5 animate-fade-up" key={`title-${chapterNum}`}>
          <div className="text-sm font-heading font-bold text-primary uppercase tracking-widest">
            Chapter {chapter.chapterNumber} · {chapter.locationName}
          </div>
          <h1 className="font-display text-3xl md:text-4xl mt-1">{chapter.title}</h1>
        </div>

        {!chapterUnlocked ? (
          <Card className="bg-card/80 border-border text-center">
            <CardContent className="py-10">
              <Lock className="h-10 w-10 text-muted-foreground mx-auto mb-4" />
              <h2 className="font-display text-2xl mb-2">This chapter is locked!</h2>
              <p className="text-muted-foreground font-heading max-w-md mx-auto">
                Head to the <strong>{chapter.locationName}</strong> and find the hidden squirrel.
                Scan its QR code to unlock Chapter {chapter.chapterNumber}!
              </p>
              <Link href="/map">
                <Button className="mt-6 font-heading font-bold btn-press">
                  <MapPin className="h-4 w-4 mr-1.5" /> Show me the map
                </Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-5 animate-fade-up" key={`body-${chapterNum}`}>
            {/* media slot (image / GIF / MP4 with sound) */}
            <ChapterMedia url={chapter.mediaUrl} type={chapter.mediaType} title={chapter.title} />

            {/* narrative */}
            <Card className="bg-card/90 border-secondary/50">
              <CardContent className="py-5">
                <p className="text-foreground/95 font-heading text-lg leading-relaxed whitespace-pre-line">
                  {chapter.narrative}
                </p>
              </CardContent>
            </Card>

            {/* Talk to Riki chat */}
            <Card className="bg-card border-primary/40 overflow-hidden py-0 gap-0">
              <div className="flex items-center gap-2 border-b border-border/70 bg-secondary/20 px-4 py-3">
                <img
                  src={ASSETS.mascot}
                  alt=""
                  className="h-8 w-8 rounded-full object-cover object-top border border-primary/60"
                />
                <span className="font-display text-lg text-primary">Talk to Riki</span>
                <span className="ml-auto flex h-2.5 w-2.5 rounded-full bg-green-400 animate-sparkle" aria-label="Riki is online" />
              </div>

              <CardContent className="p-0">
                <div className="max-h-80 min-h-40 overflow-y-auto px-4 py-4 space-y-3">
                  {chatLog.length === 0 && (
                    <div className="text-center text-muted-foreground font-heading text-sm py-6">
                      *chitter chitter* — Say hi to Riki to get started!
                    </div>
                  )}
                  {chatLog.map((m, i) => (
                    <div
                      key={i}
                      className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                    >
                      {m.role === "assistant" && (
                        <img
                          src={ASSETS.mascot}
                          alt=""
                          className="h-7 w-7 rounded-full object-cover object-top border border-primary/50 mr-2 mt-1 shrink-0"
                        />
                      )}
                      <div
                        className={`max-w-[80%] rounded-2xl px-4 py-2.5 font-heading text-[15px] leading-relaxed ${
                          m.role === "user"
                            ? "bg-secondary text-secondary-foreground rounded-br-sm"
                            : "bg-muted text-foreground rounded-bl-sm border border-border/60"
                        }`}
                      >
                        <Streamdown>{m.content}</Streamdown>
                      </div>
                    </div>
                  ))}
                  {sendMutation.isPending && (
                    <div className="flex justify-start items-center gap-2">
                      <img
                        src={ASSETS.mascot}
                        alt=""
                        className="h-7 w-7 rounded-full object-cover object-top border border-primary/50"
                      />
                      <div className="bg-muted rounded-2xl rounded-bl-sm px-4 py-2.5 border border-border/60">
                        <Loader2 className="h-4 w-4 animate-spin text-primary" />
                      </div>
                    </div>
                  )}
                  <div ref={chatEndRef} />
                </div>

                <div className="flex items-center gap-2 border-t border-border/70 p-3">
                  <Input
                    value={input}
                    onChange={e => setInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === "Enter" && !e.shiftKey) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    placeholder="Say something to Riki…"
                    className="font-heading bg-input border-border h-11"
                    maxLength={1000}
                  />
                  <Button
                    onClick={handleSend}
                    disabled={!input.trim() || sendMutation.isPending}
                    size="icon"
                    className="h-11 w-11 shrink-0 btn-press glow-yellow"
                    aria-label="Send message"
                  >
                    <Send className="h-5 w-5" />
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* next location hint once chapter complete */}
            {completed.includes(chapterNum) && chapter.nextLocationHint && (
              <Card className="bg-primary/10 border-primary/50 animate-fade-up">
                <CardContent className="py-4 flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                  <div className="font-heading">
                    <div className="font-bold text-primary mb-0.5">Riki's hint:</div>
                    <p className="text-foreground/90">{chapter.nextLocationHint}</p>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
