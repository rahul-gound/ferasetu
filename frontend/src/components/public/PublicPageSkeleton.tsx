export default function PublicPageSkeleton() {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className="bg-white min-h-[65vh]"
    >
      <span className="sr-only">Loading page content…</span>

      {/* Top section skeleton */}
      <div className="bg-[#F8FAFC] border-b border-slate-200 py-14 sm:py-20">
        <div className="mx-auto max-w-[1280px] px-5 sm:px-8 space-y-5">
          <div className="h-4 w-32 rounded-md bg-slate-200/80 animate-pulse" />
          <div className="h-10 sm:h-12 w-full max-w-2xl rounded-xl bg-slate-200/90 animate-pulse" />
          <div className="h-5 w-full max-w-xl rounded-lg bg-slate-200/70 animate-pulse" />
          <div className="flex flex-wrap gap-3 pt-2">
            <div className="h-12 w-48 rounded-2xl bg-slate-200/90 animate-pulse" />
            <div className="h-12 w-32 rounded-2xl bg-slate-200/60 animate-pulse" />
          </div>
        </div>
      </div>

      {/* Content grid skeleton */}
      <div className="mx-auto max-w-[1280px] px-5 sm:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[0, 1, 2].map((idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4"
            >
              <div className="h-5 w-28 rounded-md bg-slate-200/80 animate-pulse" />
              <div className="h-8 w-36 rounded-lg bg-slate-200/90 animate-pulse" />
              <div className="space-y-2.5 pt-2">
                <div className="h-4 w-full rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-5/6 rounded bg-slate-100 animate-pulse" />
                <div className="h-4 w-2/3 rounded bg-slate-100 animate-pulse" />
              </div>
              <div className="h-11 w-full rounded-xl bg-slate-200/70 animate-pulse pt-2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
