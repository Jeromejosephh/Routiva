export default function PageSkeleton() {
  return (
    <div className="space-y-3 animate-pulse" aria-hidden>
      <div className="h-56 rounded-2xl bg-card" />
      <div className="h-28 rounded-2xl bg-card" />
    </div>
  );
}
