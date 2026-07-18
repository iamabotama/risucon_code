import { QRCodeSVG } from "qrcode.react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import GameNav from "@/components/GameNav";
import { ASSETS } from "@/lib/assets";
import { Printer } from "lucide-react";

/**
 * Printable QR sheet: one card per hidden squirrel location.
 * Each QR deep-links to /adventure/golden-acorn/{chapterNumber}.
 * The print styles in index.css hide nav (.no-print) and force white bg.
 */
export default function QRCodes() {
  const { data } = trpc.stories.get.useQuery({ slug: "golden-acorn" });
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  return (
    <div className="min-h-screen bg-background print:bg-white">
      <GameNav />

      <div className="container py-8 max-w-4xl">
        <div className="no-print flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-3xl md:text-4xl">
              PRINTABLE <span className="text-primary text-glow-yellow">QR CODES</span>
            </h1>
            <p className="text-muted-foreground font-heading mt-2 max-w-xl">
              Print this sheet, cut out the cards, and hide each one (with a plush squirrel!) at
              its listed venue location. Scanning a code unlocks that chapter for the player.
            </p>
          </div>
          <Button
            size="lg"
            onClick={() => window.print()}
            className="font-heading font-extrabold btn-press glow-yellow"
          >
            <Printer className="h-5 w-5 mr-1.5" /> Print Sheet
          </Button>
        </div>

        <div className="grid sm:grid-cols-2 gap-6 print:grid-cols-2 print:gap-4">
          {(data?.chapters ?? []).map(ch => {
            const url = `${origin}/adventure/golden-acorn/${ch.chapterNumber}`;
            return (
              <div
                key={ch.id}
                className="rounded-2xl border-2 border-secondary/60 bg-card print:bg-white print:border-gray-400 p-6 text-center print:break-inside-avoid"
              >
                <div className="flex items-center justify-center gap-2 mb-1">
                  <img
                    src={ASSETS.mascot}
                    alt=""
                    className="h-8 w-8 rounded-full object-cover object-top"
                  />
                  <span className="font-display text-xl text-primary print:text-purple-800">
                    RisuCon Squirrel Quest
                  </span>
                </div>
                <div className="font-heading font-bold text-lg print:text-black">
                  Squirrel #{ch.chapterNumber} — {ch.locationName}
                </div>
                <div className="text-sm text-muted-foreground print:text-gray-600 font-heading mb-4">
                  Chapter {ch.chapterNumber}: {ch.title}
                </div>
                <div className="mx-auto w-fit rounded-xl bg-white p-4">
                  <QRCodeSVG value={url} size={180} level="M" />
                </div>
                <div className="mt-4 font-heading font-bold text-primary print:text-purple-800">
                  You found me! Scan to play!
                </div>
                <div className="text-[10px] text-muted-foreground print:text-gray-500 font-mono mt-1 break-all">
                  {url}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
