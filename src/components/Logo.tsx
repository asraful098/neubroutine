export function Logo({ className = "h-8 w-8" }: { className?: string }) {
  return <img src="/favicon.svg" alt="" aria-hidden className={className} width={32} height={32} />;
}

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <Logo />
      <span className={`font-display text-base font-semibold ${light ? "text-navy-foreground" : "text-foreground"}`}>
        NEUB <span className="text-cyan">Smart</span> Routine
      </span>
    </span>
  );
}
