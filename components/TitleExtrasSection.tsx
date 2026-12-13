"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Clapperboard, ExternalLink, Play, Sparkles, UserRound, Users, X } from "lucide-react";
import { HorizontalCarousel } from "@/components/HorizontalCarousel";
import {
  apiFetch,
  ApiError,
  CastMember,
  CrewMember,
  SearchResult,
  tmdbImageUrl,
  TrailerVideo,
} from "@/lib/api/client";

interface TitleExtrasSectionProps {
  mediaType: "movie" | "tv";
  cast?: CastMember[];
  crew?: CrewMember[];
  trailers?: TrailerVideo[];
  similar?: SearchResult[];
}

export function TitleExtrasSection({
  mediaType,
  cast = [],
  crew = [],
  trailers = [],
  similar = [],
}: TitleExtrasSectionProps) {
  const router = useRouter();
  const [activeTrailer, setActiveTrailer] = useState<TrailerVideo | null>(null);
  const [openingTmdbId, setOpeningTmdbId] = useState<number | null>(null);
  const [navError, setNavError] = useState<string | null>(null);

  if (
    cast.length === 0 &&
    crew.length === 0 &&
    trailers.length === 0 &&
    similar.length === 0
  ) {
    return null;
  }

  async function openSimilar(item: SearchResult) {
    setNavError(null);
    if (item.local_id) {
      router.push(
        item.media_type === "movie" ? `/movies/${item.local_id}` : `/shows/${item.local_id}`
      );
      return;
    }
    setOpeningTmdbId(item.tmdb_id);
    try {
      const endpoint =
        item.media_type === "movie" || mediaType === "movie"
          ? `/api/proxy/catalog/movies/${item.tmdb_id}/import`
          : `/api/proxy/catalog/shows/${item.tmdb_id}/import`;
      const imported = await apiFetch<{ id: number }>(endpoint, { method: "POST" });
      router.push(
        item.media_type === "movie" || mediaType === "movie"
          ? `/movies/${imported.id}`
          : `/shows/${imported.id}`
      );
    } catch (err) {
      setNavError(
        err instanceof ApiError
          ? err.status === 401
            ? "Sign in to open unimported recommendations from TMDB."
            : err.message
          : "Failed to open title"
      );
    } finally {
      setOpeningTmdbId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Trailers & Videos */}
      {trailers.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Clapperboard className="h-4 w-4 text-indigo-400" />
            <h2 className="text-base font-semibold text-white">Trailers &amp; Videos</h2>
          </div>

          <HorizontalCarousel className="gap-3 pb-1">
            {trailers.map((video) => {
              const isYoutube = video.site.toLowerCase() === "youtube";
              const thumbUrl = isYoutube
                ? `https://img.youtube.com/vi/${video.key}/hqdefault.jpg`
                : null;
              return (
                <div
                  key={video.id}
                  className="flex w-64 shrink-0 flex-col justify-between overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (isYoutube) {
                        setActiveTrailer(video);
                      } else {
                        window.open(video.url, "_blank", "noopener,noreferrer");
                      }
                    }}
                    className="group relative aspect-video w-full overflow-hidden bg-slate-900"
                  >
                    {thumbUrl ? (
                      <Image
                        src={thumbUrl}
                        alt={video.name}
                        fill
                        unoptimized
                        className="object-cover transition duration-300 group-hover:scale-105"
                        sizes="256px"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        {video.site}
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-black/35 transition group-hover:bg-black/20">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-indigo-600/90 text-white shadow-lg">
                        <Play className="ml-0.5 h-5 w-5 fill-white" />
                      </span>
                    </div>
                    {video.official && (
                      <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-300">
                        Official
                      </span>
                    )}
                  </button>
                  <div className="flex items-center justify-between gap-2 p-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-100">{video.name}</p>
                      <p className="text-[11px] text-slate-400">{video.type || video.site}</p>
                    </div>
                    <a
                      href={video.url}
                      target="_blank"
                      rel="noreferrer"
                      title="Open externally"
                      className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              );
            })}
          </HorizontalCarousel>
        </section>
      )}

      {/* Cast & Crew */}
      {(cast.length > 0 || crew.length > 0) && (
        <section className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-cyan-400" />
            <h2 className="text-base font-semibold text-white">Cast &amp; Crew</h2>
          </div>

          {crew.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {crew.map((member) => (
                <span
                  key={`${member.id}-${member.job}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-1 text-xs"
                >
                  <span className="font-semibold text-slate-200">{member.name}</span>
                  <span className="text-slate-400">&middot; {member.job}</span>
                </span>
              ))}
            </div>
          )}

          {cast.length > 0 && (
            <HorizontalCarousel className="gap-3 pb-1">
              {cast.map((person) => {
                const avatar = tmdbImageUrl(person.profile_path, "w185");
                return (
                  <div
                    key={person.id}
                    className="w-28 shrink-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70"
                  >
                    <div className="relative h-36 w-full bg-slate-800">
                      {avatar ? (
                        <Image
                          src={avatar}
                          alt={person.name}
                          fill
                          className="object-cover"
                          sizes="112px"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-slate-500">
                          <UserRound className="h-8 w-8" />
                        </div>
                      )}
                    </div>
                    <div className="p-2">
                      <p className="truncate text-xs font-semibold text-white">{person.name}</p>
                      {person.character && (
                        <p className="mt-0.5 truncate text-[11px] text-slate-400">
                          {person.character}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </HorizontalCarousel>
          )}
        </section>
      )}

      {/* More Like This */}
      {similar.length > 0 && (
        <section className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 sm:p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-amber-400" />
            <h2 className="text-base font-semibold text-white">More Like This</h2>
          </div>

          {navError && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {navError}
            </p>
          )}

          <HorizontalCarousel className="gap-3 pb-1">
            {similar.map((item) => {
              const poster = tmdbImageUrl(item.poster_path, "w185");
              const isBusy = openingTmdbId === item.tmdb_id;
              return (
                <button
                  key={`${item.media_type}-${item.tmdb_id}`}
                  type="button"
                  disabled={openingTmdbId !== null}
                  onClick={() => openSimilar(item)}
                  className="group flex w-32 shrink-0 flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-950/70 text-left transition hover:border-indigo-500/60 disabled:opacity-60"
                >
                  <div className="relative h-44 w-full bg-slate-800">
                    {poster ? (
                      <Image
                        src={poster}
                        alt={item.title}
                        fill
                        className="object-cover transition duration-300 group-hover:scale-105"
                        sizes="128px"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-500">
                        No poster
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="truncate text-xs font-semibold text-white group-hover:text-indigo-300">
                      {isBusy ? "Opening..." : item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      {item.year ?? (item.local_id ? "In Library" : "TMDB")}
                    </p>
                  </div>
                </button>
              );
            })}
          </HorizontalCarousel>
        </section>
      )}

      {/* Embedded YouTube Player Modal */}
      {activeTrailer && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
          onClick={() => setActiveTrailer(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-3xl overflow-hidden rounded-2xl border border-slate-700 bg-slate-950 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">{activeTrailer.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTrailer(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="aspect-video w-full bg-black">
              <iframe
                src={`https://www.youtube.com/embed/${activeTrailer.key}?autoplay=1`}
                title={activeTrailer.name}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
