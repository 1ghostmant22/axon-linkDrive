export function SkeletonCard({ className = '' }) {
  return (
    <div className={`bg-surface-card border border-line rounded-2xl p-5 animate-pulse ${className}`}>
      <div className="w-9 h-9 rounded-xl bg-line/50 mb-3" />
      <div className="h-6 w-20 bg-line/50 rounded mb-2" />
      <div className="h-3 w-28 bg-line/30 rounded" />
    </div>
  );
}

export function SkeletonTable({ rows = 5, cols = 5 }) {
  return (
    <div className="bg-surface-card border border-line rounded-2xl overflow-hidden animate-pulse">
      <div className="border-b border-line px-4 py-3 flex gap-8">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="h-3 bg-line/40 rounded flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="px-4 py-4 flex gap-8 border-b border-line/20">
          {Array.from({ length: cols }).map((_, c) => (
            <div key={c} className="h-3 bg-line/20 rounded flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonChart({ className = '' }) {
  return (
    <div className={`bg-surface-card border border-line rounded-2xl p-5 animate-pulse ${className}`}>
      <div className="h-4 w-40 bg-line/40 rounded mb-4" />
      <div className="flex items-end gap-2 h-[200px]">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="flex-1 bg-line/20 rounded-t"
            style={{ height: `${30 + Math.random() * 60}%` }}
          />
        ))}
      </div>
    </div>
  );
}
