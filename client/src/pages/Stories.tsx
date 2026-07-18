import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import GameNav from "@/components/GameNav";
import { ASSETS } from "@/lib/assets";
import { ChevronRight, Lock } from "lucide-react";
import { parseCompletedChapters } from "@shared/progress";

/** Acorn emoji progress row: filled vs dimmed acorns. */
function AcornRow({ total, done }: { total: number; done: number }) {
  return (
    <div className="flex gap-0.5" aria-label={`${done} of ${total} acorns collected`}>
      {Array.from({ length: total }, (_, i) => (
        <span
          key={i}
          className={`text-lg ${i < done ? "" : "opacity-25 grayscale"}`}
        >
          🌰
        </span>
      ))}
    </div>
  );
}

/**
 * Story library: scalable grid of adventure cards straight from the database.
 * New stories appear automatically — zero code changes.
 */
export default function Stories() {
  const { isAuthenticated } = useAuth();
  const { data: stories, isLoading } = trpc.stories.list.useQuery();
  const { data: progressRows } = trpc.progress.mine.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  return (
    <div className="min-h-screen bg-background">
      <GameNav />

      <div className="relative overflow-hidden border-b border-border/60">
        <div className="absolute inset-0 halftone opacity-60" aria-hidden />
        <div className="container relative py-10 md:py-14 text-center">
          <h1 className="font-display text-4xl md:text-5xl animate-fade-up">
            CHOOSE YOUR <span className="text-primary text-glow-yellow">ADVENTURE</span>
          </h1>
          <p className="mt-3 text-muted-foreground font-heading text-lg max-w-xl mx-auto animate-fade-up">
            Every adventure is a real-world quest across the RisuCon fairgrounds. More stories are
            on the way!
          </p>
        </div>
      </div>

      <div className="container py-10 md:py-14">
        {isLoading ? (
          <div className="grid md:grid-cols-3 gap-6">
            {[0, 1, 2].map(i => (
              <Skeleton key={i} className="h-80 rounded-xl" />
            ))}
          </div>
        ) : (
          <div className="grid md:grid-cols-3 gap-6">
            {(stories ?? []).map((story, i) => {
              const playable = story.status === "playable";
              const progress = progressRows?.find(p => p.storyId === story.id);
              const doneCount = parseCompletedChapters(progress?.completedChapters).length;

              return (
                <Card
                  key={story.id}
                  className={`group overflow-hidden bg-card border-border/80 animate-fade-up h-full py-0 gap-0 ${
                    playable
                      ? "transition-transform duration-200 hover:-translate-y-1.5 hover:glow-purple"
                      : ""
                  }`}
                  style={{ animationDelay: `${i * 80}ms` }}
                >
                  <div className="relative aspect-video overflow-hidden">
                    <img
                      src={story.coverImageUrl ?? ASSETS.covers[story.slug]}
                      alt={story.title}
                      className={`h-full w-full object-cover ${
                        playable
                          ? "transition-transform duration-300 group-hover:scale-105"
                          : "grayscale-[0.35]"
                      }`}
                    />
                    <Badge
                      className={`absolute top-3 right-3 font-heading font-bold ${
                        playable
                          ? "bg-primary text-primary-foreground glow-yellow"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {playable ? "PLAY NOW" : "COMING SOON"}
                    </Badge>
                  </div>

                  <CardContent className="py-5 flex flex-col gap-3">
                    <h2 className="font-display text-2xl leading-tight">{story.title}</h2>
                    <p className="text-sm text-muted-foreground font-heading">{story.tagline}</p>

                    {playable ? (
                      <>
                        {isAuthenticated && <AcornRow total={7} done={doneCount} />}
                        <Link href={`/adventure/${story.slug}`}>
                          <Button className="w-full font-heading font-extrabold btn-press glow-yellow mt-1">
                            {doneCount > 0
                              ? doneCount >= 7
                                ? "Replay Adventure"
                                : "Continue Adventure"
                              : "Start Adventure"}
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </Link>
                      </>
                    ) : (
                      <Button
                        disabled
                        variant="secondary"
                        className="w-full font-heading font-bold mt-1 opacity-70"
                      >
                        <Lock className="h-4 w-4 mr-1.5" />
                        Coming Soon
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
