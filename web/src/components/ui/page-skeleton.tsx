export function PageSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      <div className="h-9 w-72 animate-pulse rounded-[var(--radius-md)] bg-ink/[0.06]" />
      <div className="h-5 w-96 max-w-full animate-pulse rounded-[var(--radius-md)] bg-ink/[0.05]" />
      <div className="h-64 animate-pulse rounded-[var(--radius-lg)] bg-ink/[0.05]" />
    </div>
  );
}
