interface SkeletonRowsProps {
  rows?: number;
  columns?: number;
}

export function SkeletonRows({ rows = 5, columns = 5 }: SkeletonRowsProps) {
  return (
    <div className="divide-y divide-slate-200">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div key={rowIdx} className="flex items-center gap-4 px-5 py-3.5">
          {Array.from({ length: columns }).map((__, colIdx) => (
            <div
              key={colIdx}
              className="h-4 flex-1 animate-pulse rounded bg-slate-200"
            />
          ))}
        </div>
      ))}
    </div>
  );
}
