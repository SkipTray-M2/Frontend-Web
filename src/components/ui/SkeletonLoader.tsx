interface SkeletonBlockProps {
  className?: string;
}

export function SkeletonBlock({ className = '' }: SkeletonBlockProps) {
  return <div className={`skeleton-sweep rounded ${className}`} aria-hidden="true" />;
}

interface SkeletonRowsProps {
  rows?: number;
  columns?: number;
}

export function SkeletonRows({ rows = 5, columns = 5 }: SkeletonRowsProps) {
  return (
    <div className="divide-y divide-slate-200" aria-busy="true" aria-label="Loading records">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <div key={rowIdx} className="flex items-center gap-4 px-5 py-3.5">
          {Array.from({ length: columns }).map((__, colIdx) => (
            <SkeletonBlock key={colIdx} className="h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonTableBody({ rows = 5, columns = 5 }: SkeletonRowsProps) {
  return (
    <tbody className="divide-y divide-slate-200 bg-white" aria-busy="true">
      {Array.from({ length: rows }).map((_, rowIdx) => (
        <tr key={rowIdx}>
          {Array.from({ length: columns }).map((__, colIdx) => (
            <td key={colIdx} className="px-5 py-3.5 align-middle">
              <SkeletonBlock
                className={`h-4 ${colIdx === 0 ? 'w-32' : colIdx === columns - 1 ? 'ml-auto w-20' : 'w-full max-w-[10rem]'}`}
              />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}

export function SkeletonKpiGrid({ count = 4 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
      aria-busy="true"
      aria-label="Loading summary metrics"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-2.5">
              <SkeletonBlock className="h-3 w-24" />
              <SkeletonBlock className="h-7 w-16" />
              <SkeletonBlock className="h-3 w-32" />
            </div>
            <SkeletonBlock className="h-10 w-10 shrink-0 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonFormCard() {
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5" aria-busy="true" aria-label="Loading settings form">
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-3">
        <div className="space-y-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="space-y-1.5">
              <SkeletonBlock className="h-3.5 w-32" />
              <SkeletonBlock className="h-9 w-full rounded-lg" />
            </div>
          ))}
          <div className="flex justify-end gap-2.5 border-t border-slate-200 pt-4">
            <SkeletonBlock className="h-9 w-28 rounded-lg" />
            <SkeletonBlock className="h-9 w-40 rounded-lg" />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2">
        <div className="space-y-4">
          <SkeletonBlock className="h-3.5 w-40" />
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
            <div className="flex items-center gap-3">
              <SkeletonBlock className="h-9 w-9 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <SkeletonBlock className="h-4 w-36" />
                <SkeletonBlock className="h-3 w-28" />
              </div>
            </div>
            <SkeletonBlock className="h-9 w-full rounded-lg" />
            <SkeletonBlock className="h-9 w-full rounded-lg" />
          </div>
          <SkeletonBlock className="h-24 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}

export function SkeletonKanbanCards({ count = 2 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading kitchen orders">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <div className="flex items-center justify-between gap-2">
            <SkeletonBlock className="h-6 w-16" />
            <div className="flex items-center gap-1.5">
              <SkeletonBlock className="h-5 w-16 rounded-full" />
              <SkeletonBlock className="h-5 w-20 rounded-md" />
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <SkeletonBlock className="h-5 w-24 rounded-md" />
            <SkeletonBlock className="h-5 w-20 rounded-md" />
          </div>
          <div className="mt-3 space-y-2 border-t border-b border-slate-100 py-2.5">
            <SkeletonBlock className="h-4 w-4/5" />
            <SkeletonBlock className="h-4 w-3/5" />
          </div>
          <SkeletonBlock className="mt-3 h-8 w-full rounded-lg" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonHandoverReadyList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-2" aria-busy="true" aria-label="Loading ready orders">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="rounded-lg border border-slate-200 bg-white p-2.5">
          <div className="flex items-center justify-between gap-2">
            <SkeletonBlock className="h-4 w-14" />
            <SkeletonBlock className="h-4 w-20 rounded-full" />
          </div>
          <SkeletonBlock className="mt-2 h-3.5 w-4/5" />
        </div>
      ))}
    </div>
  );
}

export function PortalShellSkeleton({ message = 'Loading portal...' }: { message?: string }) {
  return (
    <div className="flex min-h-screen bg-slate-50" aria-busy="true" aria-label={message}>
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
        <div className="flex h-full flex-col justify-between p-4">
          <div className="space-y-6">
            <div className="flex items-center gap-2.5 border-b border-slate-200 pb-4">
              <SkeletonBlock className="h-9 w-9 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <SkeletonBlock className="h-4 w-28" />
                <SkeletonBlock className="h-3 w-20" />
              </div>
            </div>
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, idx) => (
                <SkeletonBlock key={idx} className="h-9 w-full rounded-lg" />
              ))}
            </div>
          </div>
          <div className="space-y-2 border-t border-slate-200 pt-4">
            <SkeletonBlock className="h-4 w-32" />
            <SkeletonBlock className="h-3 w-40" />
            <SkeletonBlock className="h-8 w-full rounded-lg" />
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-slate-200 bg-white px-6">
          <SkeletonBlock className="h-4 w-44" />
          <SkeletonBlock className="h-7 w-28 rounded-full" />
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6">
          <div className="space-y-2">
            <SkeletonBlock className="h-6 w-56" />
            <SkeletonBlock className="h-4 w-80 max-w-full" />
          </div>

          <SkeletonKpiGrid count={4} />

          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
              <SkeletonBlock className="h-9 w-72 max-w-full rounded-lg" />
              <SkeletonBlock className="h-4 w-24" />
            </div>
            <SkeletonRows rows={5} columns={5} />
          </div>
        </main>
      </div>
    </div>
  );
}
