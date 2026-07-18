import { Link, useLocation } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { Button } from "@/components/ui/button";
import { ASSETS } from "@/lib/assets";
import { Map, BookOpen, LogOut, Menu, X } from "lucide-react";
import { useState } from "react";

/**
 * Global top navigation shared across all pages.
 * Dark anime style: translucent purple bar with yellow glow accents.
 */
export default function GameNav() {
  const { user, isAuthenticated, logout } = useAuth();
  const [location] = useLocation();
  const [open, setOpen] = useState(false);

  const links = [
    { href: "/adventures", label: "Adventures", icon: BookOpen },
    { href: "/map", label: "Quest Map", icon: Map },
  ];

  return (
    <header className="sticky top-0 z-50 border-b border-border/60 bg-background/85 backdrop-blur-md no-print">
      <div className="container flex h-16 items-center justify-between gap-3">
        <Link href="/" className="flex items-center gap-2 shrink-0">
          <img
            src={ASSETS.mascot}
            alt="Riki"
            className="h-10 w-10 rounded-full object-cover object-top border-2 border-primary/70"
          />
          <span className="font-display text-lg md:text-2xl text-primary text-glow-yellow leading-none">
            RisuCon Squirrel Quest
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-1">
          {links.map(l => (
            <Link key={l.href} href={l.href}>
              <Button
                variant={location === l.href ? "secondary" : "ghost"}
                size="sm"
                className="font-heading font-bold"
              >
                <l.icon className="h-4 w-4 mr-1.5" />
                {l.label}
              </Button>
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <span className="text-sm text-muted-foreground font-heading max-w-[140px] truncate">
                {user?.name ?? "Adventurer"}
              </span>
              <Button variant="ghost" size="icon" onClick={() => logout()} aria-label="Sign out">
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Link href="/adventures">
              <Button size="sm" className="font-heading font-bold btn-press glow-yellow">
                Start Playing
              </Button>
            </Link>
          )}
        </div>

        <Button
          variant="ghost"
          size="icon"
          className="md:hidden"
          onClick={() => setOpen(v => !v)}
          aria-label="Toggle menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {open && (
        <div className="md:hidden border-t border-border/60 bg-background/95 backdrop-blur-md animate-fade-up">
          <div className="container py-3 flex flex-col gap-1">
            {links.map(l => (
              <Link key={l.href} href={l.href} onClick={() => setOpen(false)}>
                <Button
                  variant={location === l.href ? "secondary" : "ghost"}
                  className="w-full justify-start font-heading font-bold"
                >
                  <l.icon className="h-4 w-4 mr-2" />
                  {l.label}
                </Button>
              </Link>
            ))}
            {isAuthenticated ? (
              <Button
                variant="ghost"
                className="w-full justify-start font-heading font-bold"
                onClick={() => {
                  logout();
                  setOpen(false);
                }}
              >
                <LogOut className="h-4 w-4 mr-2" />
                Sign out {user?.name ? `(${user.name})` : ""}
              </Button>
            ) : (
              <Link href="/adventures" onClick={() => setOpen(false)}>
                <Button className="w-full font-heading font-bold">Start Playing</Button>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
