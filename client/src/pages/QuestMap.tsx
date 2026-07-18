import { Link } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import GameNav from "@/components/GameNav";
import { ASSETS } from "@/lib/assets";
import { ChevronRight, MapPin } from "lucide-react";
import { parseCompletedChapters } from "@shared/progress";

/**
 * Quest Map page: the old-school parchment adventure map artwork plus a
 * legend of the 7 squirrel locations pulled live from the database.
 */
export default function QuestMap() {
  const { isAuthenticated } = useAuth();
  const { data } = trpc.stories.get.useQuery({ slug: "golden-acorn" });
  const { data: progressRows } = trpc.progress.mine.useQuery(undefined, {
    enabled: isAuthenticated,
  });

  const progress = progressRows?.find(p => p.storyId === data?.story.id);
  const completed: number[] = parseCompletedChapters(progress?.completedChapters);

  return (
    <div className="min-h-screen bg-background">
      <GameNav />

      <div className="container py-8 md:py-12">
        <div className="text-center mb-8 animate-fade-up">
          <h1 className="font-display text-4xl md:text-5xl">
            THE <span className="text-primary text-glow-yellow">QUEST MAP</span>
          </h1>
          <p className="mt-3 text-muted-foreground font-heading text-lg max-w-2xl mx-auto">
            Seven squirrels hide across the fairgrounds — from the Main Entrance trail past the
            Vendor Halls, Panel Keep, Activity/Game rooms, LARP Meadow, Cosplay Barn, Picnic
            Grove, Photo Garden, White Tent, Merch Outpost, and the Arena.
          </p>
        </div>

        <div className="rounded-2xl overflow-hidden border-2 border-primary/40 glow-purple animate-fade-up">
          <img src={ASSETS.questMap} alt="RisuCon fairgrounds adventure map" className="w-full" />
        </div>

        {/* Location legend from the database */}
        <div className="mt-10">
          <h2 className="font-display text-2xl md:text-3xl mb-5">
            SQUIRREL <span className="text-primary text-glow-yellow">HIDEOUTS</span>
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {(data?.chapters ?? []).map((ch, i) => {
              const done = completed.includes(ch.chapterNumber);
              return (
                <Card
                  key={ch.id}
                  className={`bg-card border-border/80 animate-fade-up ${done ? "border-primary/60" : ""}`}
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  <CardContent className="py-4 flex items-start gap-3">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-lg ${
                        done
                          ? "bg-primary text-primary-foreground glow-yellow"
                          : "bg-secondary/40 text-foreground border border-secondary"
                      }`}
                    >
                      {done ? "🌰" : ch.chapterNumber}
                    </div>
                    <div>
                      <div className="font-heading font-bold leading-tight">{ch.locationName}</div>
                      <div className="text-xs text-muted-foreground font-heading mt-0.5">
                        Chapter {ch.chapterNumber}: {ch.title}
                        {done && " — collected!"}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        <div className="mt-10 text-center">
          <Link href="/adventure/golden-acorn">
            <Button
              size="lg"
              className="h-13 px-8 text-lg font-heading font-extrabold btn-press glow-yellow rounded-xl"
            >
              <MapPin className="h-5 w-5 mr-1.5" />
              Begin the Hunt
              <ChevronRight className="h-5 w-5" />
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
