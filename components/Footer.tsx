import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-slate-800/80 bg-slate-950/70 py-6 pb-24 text-xs text-slate-400 lg:pb-6">
      <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-3 px-4 sm:flex-row sm:items-center sm:px-6">
        <p className="leading-relaxed">
          TrackIT &mdash; TV &amp; Movie Progress Tracker. This product uses the TMDB API
          but is not endorsed or certified by TMDB.
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Link href="/settings/appearance" className="hover:text-slate-200">
            Appearance
          </Link>
          <Link href="/settings/backup" className="hover:text-slate-200">
            Backup &amp; Restore
          </Link>
          <Link href="/activate" className="hover:text-slate-200">
            Activate Device
          </Link>
          <Link href="/settings/api-apps" className="hover:text-slate-200">
            Developer API Apps
          </Link>
        </div>
      </div>
    </footer>
  );
}
