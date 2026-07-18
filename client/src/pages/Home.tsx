import { Link } from "wouter";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import GameNav from "@/components/GameNav";
import { ASSETS } from "@/lib/assets";
import { QrCode, MessageCircle, Trophy, MapPin, Sparkles, ChevronRight } from "lucide-react";

/**
 * Landing page: everything at a glance + one dominant "Start Your Adventure" CTA.
 * Sections: hero, How It Works, story library preview, quest map teaser, footer.
 */
export default function Home() {
  const { data: stories } = trpc.stories.list.useQuery();

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <GameNav />

      {/* ---------- HERO ---------- */}
      <section className="relative overflow-hidden">
        {/* layered anime backdrop */}
        <div className="absolute inset-0 halftone" aria-hidden />
        <div
          className="absolute inset-0"
          style={{
            background:
              "radial-gradient(ellipse 80% 60% at 70% 40%, oklch(0.45 0.19 295 / 0.35), transparent 65%)",
          }}
          aria-hidden
        />

        <div className="container relative grid md:grid-cols-2 gap-6 md:gap-10 items-center py-14 md:py-24">
          <div className="animate-fade-up order-2 md:order-1">
            <Badge className="mb-4 bg-secondary text-secondary-foreground font-heading font-bold border border-primary/40">
              <Sparkles className="h-3.5 w-3.5 mr-1" />
              Live at RisuCon 2026
            </Badge>
            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl leading-[0.95] text-foreground">
              HELP RIKI FIND THE{" "}
              <span className="text-primary text-glow-yellow">GOLDEN ACORN!</span>
            </h1>
            <p className="mt-5 text-lg md:text-xl text-muted-foreground font-heading max-w-xl">
              Seven squirrels are hiding around the fairgrounds. Scan their QR codes, chat with
              Riki, and unlock the legend — chapter by chapter.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/adventures">
                <Button
                  size="lg"
                  className="h-14 px-8 text-lg font-heading font-extrabold btn-press glow-yellow rounded-xl"
                >
                  START YOUR ADVENTURE
                  <ChevronRight className="h-5 w-5 ml-1" />
                </Button>
              </Link>
              <Link href="/map">
                <Button
                  size="lg"
                  variant="outline"
                  className="h-14 px-6 text-lg font-heading font-bold btn-press rounded-xl border-secondary bg-secondary/20"
                >
                  <MapPin className="h-5 w-5 mr-1.5" />
                  View Quest Map
                </Button>
              </Link>
            </div>
          </div>

          <div className="relative order-1 md:order-2 animate-fade-up">
            <div className="absolute inset-0 speedlines rounded-full scale-125 opacity-70" aria-hidden />
            <img
              src={ASSETS.mascot}
              alt="Riki the squirrel, hero of the quest"
              className="relative mx-auto w-56 sm:w-72 md:w-96 drop-shadow-[0_0_35px_oklch(0.88_0.17_95_/_0.45)] animate-float"
            />
          </div>
        </div>
      </section>

      {/* ---------- HOW IT WORKS ---------- */}
      <section className="border-y border-border/60 bg-card/60">
        <div className="container py-12 md:py-16">
          <h2 className="font-display text-3xl md:text-4xl text-center mb-10">
            HOW IT <span className="text-primary text-glow-yellow">WORKS</span>
          </h2>
          <div className="grid sm:grid-cols-3 gap-5">
            {[
              {
                icon: QrCode,
                title: "Scan QR",
                text: "Find a hidden squirrel at the venue and scan its QR code to unlock a chapter.",
              },
              {
                icon: MessageCircle,
                title: "Chat with Riki",
                text: "Talk to Riki! He responds to YOU — help him search, solve clues, and outsmart Shadow.",
              },
              {
                icon: Trophy,
                title: "Collect them all",
                text: "Earn all 7 golden acorns to complete the quest and join the grand celebration.",
              },
            ].map((step, i) => (
              <Card
                key={step.title}
                className="relative bg-card border-border/80 overflow-hidden animate-fade-up"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="absolute top-0 left-0 h-1 w-full bg-gradient-to-r from-secondary to-primary" />
                <CardContent className="pt-8 pb-6 text-center">
                  <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-secondary/40 border border-secondary glow-purple">
                    <step.icon className="h-8 w-8 text-primary" />
                  </div>
                  <div className="font-display text-2xl mb-2">
                    <span className="text-primary mr-2">{i + 1}.</span>
                    {step.title}
                  </div>
                  <p className="text-muted-foreground font-heading">{step.text}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- STORY LIBRARY PREVIEW ---------- */}
      <section className="relative">
        <div className="container py-14 md:py-20">
          <div className="flex items-end justify-between mb-8 gap-4 flex-wrap">
            <h2 className="font-display text-3xl md:text-4xl">
              CHOOSE YOUR <span className="text-primary text-glow-yellow">ADVENTURE</span>
            </h2>
            <Link href="/adventures">
              <Button variant="ghost" className="font-heading font-bold text-primary">
                See all <ChevronRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {(stories ?? []).map((story, i) => {
              const playable = story.status === "playable";
              return (
                <Link
                  key={story.id}
                  href={playable ? `/adventure/${story.slug}` : "/adventures"}
                >
                  <Card
                    className="group overflow-hidden bg-card border-border/80 transition-transform duration-200 hover:-translate-y-1.5 hover:glow-purple cursor-pointer animate-fade-up h-full py-0 gap-0"
                    style={{ animationDelay: `${i * 80}ms` }}
                  >
                    <div className="relative aspect-video overflow-hidden">
                      <img
                        src={story.coverImageUrl ?? ASSETS.covers[story.slug]}
                        alt={story.title}
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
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
                    <CardContent className="py-5">
                      <h3 className="font-display text-2xl leading-tight">{story.title}</h3>
                      <p className="mt-2 text-sm text-muted-foreground font-heading line-clamp-2">
                        {story.tagline}
                      </p>
                    </CardContent>
                  </Card>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* ---------- QUEST MAP TEASER ---------- */}
      <section className="border-t border-border/60 bg-card/60 relative overflow-hidden">
        <div className="absolute inset-0 halftone opacity-60" aria-hidden />
        <div className="container relative py-14 md:py-20 grid md:grid-cols-2 gap-8 items-center">
          <div className="animate-fade-up">
            <h2 className="font-display text-3xl md:text-4xl">
              THE <span className="text-primary text-glow-yellow">QUEST MAP</span>
            </h2>
            <p className="mt-4 text-lg text-muted-foreground font-heading max-w-md">
              Seven squirrels. Seven locations. From the Photo Garden to the Merch Outpost — track
              your acorn trail across the whole fairgrounds on an old-school adventurer's map.
            </p>
            <Link href="/map">
              <Button
                size="lg"
                variant="outline"
                className="mt-6 font-heading font-bold btn-press border-primary/60 bg-primary/10 text-primary"
              >
                <MapPin className="h-5 w-5 mr-1.5" />
                Open the Map
              </Button>
            </Link>
          </div>
          <Link href="/map">
            <div className="relative rounded-2xl overflow-hidden border-2 border-primary/40 glow-purple cursor-pointer transition-transform duration-200 hover:scale-[1.02]">
              <img src={ASSETS.questMap} alt="RisuCon Quest Map" className="w-full" />
            </div>
          </Link>
        </div>
      </section>

      {/* ---------- FOOTER ---------- */}
      <footer className="border-t border-border/60 py-8">
        <div className="container flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-muted-foreground font-heading">
          <div className="flex items-center gap-2">
            <img src={ASSETS.mascot} alt="" className="h-6 w-6 rounded-full object-cover object-top" />
            <span>RisuCon Squirrel Quest</span>
          </div>
          <span>Find Riki. Save the acorn. Have fun!</span>
        </div>
      </footer>
    </div>
  );
}
