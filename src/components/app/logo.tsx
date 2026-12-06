import { Link } from "@tanstack/react-router";

export function Logo({ inverted }: { inverted?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2">
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <rect
          width="32"
          height="32"
          rx="8"
          fill={inverted ? "var(--sidebar-primary)" : "var(--primary)"}
        />
        <path
          d="M9 11h6v6H9zM17 15h6v6h-6z"
          fill={inverted ? "var(--sidebar)" : "var(--primary-foreground)"}
        />
        <path d="M15 14h2v2h-2z" fill={inverted ? "var(--sidebar)" : "var(--chart-2)"} />
      </svg>
      <span
        className={`text-base font-bold tracking-tight ${inverted ? "text-sidebar-accent-foreground" : "text-foreground"}`}
      >
        UMKM <span className={inverted ? "text-sidebar-primary" : "text-success"}>Fund Trace</span>
      </span>
    </Link>
  );
}
