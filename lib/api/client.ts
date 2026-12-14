import type { components } from "./schema";

export interface StreamingSubscription {
  provider_id: number;
  provider_name: string;
  logo_path: string;
}

export type User = components["schemas"]["UserOut"] & {
  is_private?: boolean;
  notify_new_episodes?: boolean;
  notify_movie_releases?: boolean;
  watch_region?: string;
  streaming_subscriptions?: StreamingSubscription[];
  has_custom_tmdb_api_key?: boolean;
  tmdb_api_key_masked?: string | null;
};
export type Movie = components["schemas"]["MovieOut"];
export interface CastMember {
  id: number;
  name: string;
  character: string;
  profile_path: string;
}
export interface CrewMember {
  id: number;
  name: string;
  job: string;
  department: string;
  profile_path: string;
}
export interface TrailerVideo {
  id: string;
  name: string;
  site: string;
  key: string;
  type: string;
  official: boolean;
  url: string;
}
export type MovieDetail = Movie & {
  cast?: CastMember[];
  crew?: CrewMember[];
  trailers?: TrailerVideo[];
  similar?: SearchResult[];
};
export type Show = components["schemas"]["ShowOut"];
export type ShowDetail = components["schemas"]["ShowDetailOut"] & {
  cast?: CastMember[];
  crew?: CrewMember[];
  trailers?: TrailerVideo[];
  similar?: SearchResult[];
};
export type Season = components["schemas"]["SeasonOut"];
export type Episode = components["schemas"]["EpisodeOut"];
export type ShowProgress = components["schemas"]["ShowProgressOut"] & {
  episode_plays?: Record<string, number>;
  rating?: number | null;
  watchlist_id?: number | null;
  hidden?: boolean;
};
export type MyShowItem = Omit<components["schemas"]["MyShowItemOut"], "progress"> & {
  progress: ShowProgress;
};
export interface CalendarEpisodeItem {
  item_type: "episode";
  air_date: string;
  watched: boolean;
  show: Show;
  episode: Episode;
}

export interface CalendarMovieItem {
  item_type: "movie";
  release_date: string;
  watched: boolean;
  movie: Movie;
}

export interface CalendarDayGroup {
  date: string;
  episodes: CalendarEpisodeItem[];
  movies: CalendarMovieItem[];
}

export interface CalendarResponse {
  start_date: string;
  end_date: string;
  days: number;
  total_episodes: number;
  total_movies: number;
  feed_path: string;
  dates: CalendarDayGroup[];
}

export type MyMovieItem = components["schemas"]["MyMovieItemOut"] & {
  watchlist_id?: number | null;
};

export interface WatchHistoryItem {
  id: number;
  item_type: "movie" | "episode" | string;
  watched_at: string;
  action: string;
  movie: Movie | null;
  show: Show | null;
  episode: Episode | null;
}
export interface CustomListItem {
  id: number;
  list_id: number;
  item_type: "movie" | "show" | string;
  position: number;
  notes: string | null;
  added_at: string;
  movie: Movie | null;
  show: Show | null;
}
export interface CustomListSummary {
  id: number;
  user_id: number;
  owner_username: string;
  name: string;
  description: string | null;
  is_public: boolean;
  items_count: number;
  created_at: string;
  updated_at: string;
  contains_item: boolean;
  preview_posters: string[];
}
export interface CustomListDetail extends CustomListSummary {
  items: CustomListItem[];
}
export type WatchlistItem = components["schemas"]["WatchlistItemOut"];
export type Rating = components["schemas"]["RatingOut"];
export type SearchResult = components["schemas"]["SearchResultItem"] & {
  watchlist_id?: number | null;
  release_date?: string | null;
  watched?: boolean;
  plays?: number;
  episodes_watched?: number;
  aired_episodes?: number;
  progress_percent?: number;
  watch_status?: string | null;
};
export interface CatalogGenre {
  id: number;
  name: string;
}
export interface CatalogGenres {
  movie: CatalogGenre[];
  tv: CatalogGenre[];
}
export interface MonthlyWatchStat {
  month: string;
  label: string;
  watch_minutes: number;
  movies_count: number;
  episodes_count: number;
}

export interface NamedStatBucket {
  name: string;
  count: number;
  watch_minutes: number;
}

export interface YearInReviewTopItem {
  item_type: "movie" | "show" | string;
  title: string;
  poster_path: string;
  plays: number;
  watch_minutes: number;
  local_id: number;
}

export type UserStats = components["schemas"]["UserStatsOut"] & {
  available_years?: number[];
  monthly_watch_time?: MonthlyWatchStat[];
  top_genres?: NamedStatBucket[];
  release_decades?: NamedStatBucket[];
};

export interface YearlyStats {
  year: number;
  available_years: number[];
  total_watch_minutes: number;
  movies_watched: number;
  episodes_watched: number;
  unique_shows_watched: number;
  active_days: number;
  longest_streak_days: number;
  top_month: MonthlyWatchStat | null;
  monthly_watch_time: MonthlyWatchStat[];
  top_genres: NamedStatBucket[];
  release_decades: NamedStatBucket[];
  top_movies: YearInReviewTopItem[];
  top_shows: YearInReviewTopItem[];
}
export type OAuthClient = components["schemas"]["OAuthClientOut"];
export type OAuthClientCreated = components["schemas"]["OAuthClientCreatedOut"];

export interface WatchProviderItem {
  provider_id: number;
  provider_name: string;
  logo_path: string;
  display_priority: number;
}

export interface WatchProviders {
  tmdb_id: number;
  media_type: "movie" | "tv" | string;
  region: string;
  link: string | null;
  available_regions: string[];
  flatrate: WatchProviderItem[];
  free: WatchProviderItem[];
  ads: WatchProviderItem[];
  rent: WatchProviderItem[];
  buy: WatchProviderItem[];
}

export interface CommunityUserSummary {
  id: number;
  username: string;
  display_name: string;
  created_at: string;
  is_private: boolean;
  can_view_library: boolean;
  followers_count: number;
  following_count: number;
  is_following: boolean;
  follow_requested: boolean;
  follows_you: boolean;
  incoming_request_pending: boolean;
  movies_watched: number;
  episodes_watched: number;
  shows_watching: number;
  shows_completed: number;
  watchlist_count: number;
}

export interface FollowStatus {
  username: string;
  status: "none" | "pending" | "accepted";
  following: boolean;
  requested: boolean;
  followers_count: number;
  following_count: number;
}

export interface CommunityNotification {
  id: number;
  type:
    | "new_follower"
    | "follow_request"
    | "follow_request_accepted"
    | "episode_aired"
    | "movie_released"
    | string;
  is_read: boolean;
  created_at: string;
  actor: CommunityUserSummary | null;
  show?: Show | null;
  episode?: Episode | null;
  movie?: Movie | null;
  release_date?: string | null;
}

export interface NotificationPage extends PaginatedResponse<CommunityNotification> {
  unread_count: number;
  pending_requests_count: number;
}

export interface UnreadCounts {
  unread_count: number;
  pending_requests_count: number;
}

export interface ReleaseSyncResult {
  created: number;
  unread_count: number;
  pending_requests_count: number;
}

export interface SuitabilityWarning {
  category: string;
  label: string;
  severity: "mild" | "moderate" | "severe" | string;
  source: "dtdd" | "tmdb" | string;
  yes_votes: number;
  no_votes: number;
}

export interface ContentSuitability {
  verdict: "safe" | "caution" | "unsafe" | "unknown" | string;
  verdict_label: string;
  certification: string | null;
  certification_country: string;
  safe_with_parents: boolean | null;
  warnings: SuitabilityWarning[];
  sources: string[];
}

export interface RemoveFollowerResponse {
  username: string;
  removed: boolean;
  followers_count: number;
  following_count: number;
}

export interface PublicUserShow {
  show: Show;
  episodes_watched: number;
  aired_episodes: number;
  progress_percent: number;
  status: string;
  last_watched_at: string | null;
  rating: number | null;
}

export interface PublicUserMovie {
  movie: Movie;
  plays: number;
  last_watched_at: string;
  rating: number | null;
}

export interface CommunityFeedItem {
  activity_type:
    | "watched_movie"
    | "watched_episode"
    | "want_to_watch_movie"
    | "want_to_watch_show";
  timestamp: string;
  user: {
    id: number;
    username: string;
    display_name: string;
  };
  movie: Movie | null;
  show: Show | null;
  episode: Episode | null;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  has_next: boolean;
  has_prev: boolean;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function formatApiErrorDetail(detail: unknown, status: number): string {
  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }
  if (Array.isArray(detail) && detail.length > 0) {
    const messages = detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const obj = item as { loc?: unknown[]; msg?: unknown };
          const rawMsg =
            typeof obj.msg === "string" ? obj.msg.replace(/^Value error,\s*/i, "") : "";
          const field = Array.isArray(obj.loc)
            ? obj.loc[obj.loc.length - 1]
            : undefined;
          if (rawMsg && field && typeof field === "string" && field !== "body") {
            const niceField = field.replaceAll("_", " ");
            if (rawMsg.toLowerCase().includes(niceField.toLowerCase())) {
              return rawMsg;
            }
            return `${niceField.charAt(0).toUpperCase()}${niceField.slice(1)}: ${rawMsg}`;
          }
          if (rawMsg) return rawMsg;
        }
        return null;
      })
      .filter((m): m is string => Boolean(m));

    if (messages.length > 0) {
      return messages.join(" ");
    }
  }
  if (detail && typeof detail === "object") {
    const maybeMsg =
      (detail as { message?: unknown; msg?: unknown }).message ??
      (detail as { msg?: unknown }).msg;
    if (typeof maybeMsg === "string" && maybeMsg.trim()) {
      return maybeMsg;
    }
  }
  return `Request failed (${status})`;
}

const _inflightGets = new Map<string, Promise<unknown>>();
const _responseCache = new Map<string, { expiresAt: number; data: unknown }>();
const _MAX_CLIENT_CACHE = 200;

const _STATIC_CACHE_PREFIXES = ["/api/proxy/catalog/genres", "/api/proxy/catalog/providers"];

export function invalidateApiCache(prefix?: string): void {
  if (prefix) {
    for (const key of Array.from(_responseCache.keys())) {
      if (key.startsWith(prefix)) _responseCache.delete(key);
    }
    return;
  }
  for (const key of Array.from(_responseCache.keys())) {
    if (!_STATIC_CACHE_PREFIXES.some((p) => key.startsWith(p))) {
      _responseCache.delete(key);
    }
  }
}

function _isRetryableStatus(status: number): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const method = (init?.method || "GET").toUpperCase();
  const canDedupe = method === "GET" && !init?.headers && !init?.signal;
  if (canDedupe) {
    const existing = _inflightGets.get(path);
    if (existing) {
      return existing as Promise<T>;
    }
  }

  const maxAttempts = method === "GET" && !init?.signal ? 2 : 1;

  const run = async (): Promise<T> => {
    let res: Response | null = null;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        res = await fetch(path, {
          ...init,
          headers: {
            ...(init?.body ? { "Content-Type": "application/json" } : {}),
            ...(init?.headers || {}),
          },
        });
      } catch (err) {
        if (attempt + 1 < maxAttempts) {
          await new Promise((r) => setTimeout(r, 350));
          continue;
        }
        throw err;
      }
      if (_isRetryableStatus(res.status) && attempt + 1 < maxAttempts) {
        await new Promise((r) => setTimeout(r, 350));
        continue;
      }
      break;
    }

    if (!res) {
      throw new ApiError("Network request failed", 0);
    }

    if (method !== "GET" && res.ok) {
      invalidateApiCache();
    }

    if (res.status === 204) {
      return undefined as T;
    }
    const data = await res.json().catch(() => null);
    if (!res.ok) {
      const rawDetail =
        data && typeof data === "object" && "detail" in data
          ? (data as { detail: unknown }).detail
          : null;
      throw new ApiError(formatApiErrorDetail(rawDetail, res.status), res.status);
    }
    return data as T;
  };

  if (canDedupe) {
    const promise = run().finally(() => {
      _inflightGets.delete(path);
    });
    _inflightGets.set(path, promise);
    return promise;
  }
  return run();
}

export async function apiFetchCached<T>(path: string, ttlMs = 120_000): Promise<T> {
  const now = Date.now();
  const cached = _responseCache.get(path);
  if (cached && now < cached.expiresAt) {
    return cached.data as T;
  }
  const data = await apiFetch<T>(path);
  if (_responseCache.size >= _MAX_CLIENT_CACHE) {
    const firstKey = _responseCache.keys().next().value;
    if (firstKey !== undefined) {
      _responseCache.delete(firstKey);
    }
  }
  _responseCache.set(path, { expiresAt: now + ttlMs, data });
  return data;
}

export function formatReleaseDate(isoDate: string | null | undefined): string | null {
  if (!isoDate) return null;
  const parsed = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function tmdbImageUrl(
  path: string | null | undefined,
  size: "w92" | "w185" | "w342" | "w500" | "w780" | "w1280" = "w500"
): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `https://image.tmdb.org/t/p/${size}${path.startsWith("/") ? path : `/${path}`}`;
}

export function titleDetailHref(
  mediaType: "movie" | "tv",
  localId?: number | null,
  tmdbId?: number | null
): string {
  const base = mediaType === "movie" ? "/movies" : "/shows";
  if (localId) return `${base}/${localId}`;
  if (tmdbId) return `${base}/tmdb-${tmdbId}`;
  return base;
}

export function parseTitleRouteId(rawId: string): {
  localId: number | null;
  tmdbId: number | null;
} {
  const tmdbMatch = /^tmdb-(\d+)$/.exec(rawId);
  if (tmdbMatch) {
    const parsedTmdb = Number(tmdbMatch[1]);
    return { localId: null, tmdbId: parsedTmdb > 0 ? parsedTmdb : null };
  }
  const parsed = Number(rawId);
  if (Number.isInteger(parsed) && parsed > 0) {
    return { localId: parsed, tmdbId: null };
  }
  return { localId: null, tmdbId: null };
}

export async function toggleDiscoverWatchlistItem(
  item: SearchResult
): Promise<{ localId: number; watchlistId: number | null }> {
  if (item.watchlist_id) {
    await apiFetch(`/api/proxy/tracking/watchlist/${item.watchlist_id}`, {
      method: "DELETE",
    });
    return { localId: item.local_id!, watchlistId: null };
  }
  let localId = item.local_id;
  if (!localId) {
    const endpoint =
      item.media_type === "movie"
        ? `/api/proxy/catalog/movies/${item.tmdb_id}/import`
        : `/api/proxy/catalog/shows/${item.tmdb_id}/import`;
    const imported = await apiFetch<{ id: number }>(endpoint, { method: "POST" });
    localId = imported.id;
  }
  const created = await apiFetch<{ id: number }>("/api/proxy/tracking/watchlist", {
    method: "POST",
    body: JSON.stringify({
      item_type: item.media_type === "movie" ? "movie" : "show",
      item_id: localId,
    }),
  });
  return { localId, watchlistId: created.id };
}
