import type { components } from "./schema";

export type User = components["schemas"]["UserOut"];
export type Movie = components["schemas"]["MovieOut"];
export type Show = components["schemas"]["ShowOut"];
export type ShowDetail = components["schemas"]["ShowDetailOut"];
export type Season = components["schemas"]["SeasonOut"];
export type Episode = components["schemas"]["EpisodeOut"];
export type ShowProgress = components["schemas"]["ShowProgressOut"] & {
  rating?: number | null;
  watchlist_id?: number | null;
};
export type MyShowItem = components["schemas"]["MyShowItemOut"];
export type MyMovieItem = components["schemas"]["MyMovieItemOut"];
export type WatchlistItem = components["schemas"]["WatchlistItemOut"];
export type Rating = components["schemas"]["RatingOut"];
export type SearchResult = components["schemas"]["SearchResultItem"];
export type UserStats = components["schemas"]["UserStatsOut"];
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

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers || {}),
    },
  });
  if (res.status === 204) {
    return undefined as T;
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? String(data.detail)
        : `Request failed (${res.status})`;
    throw new ApiError(detail, res.status);
  }
  return data as T;
}

export function tmdbImageUrl(
  path: string | null | undefined,
  size: "w92" | "w342" | "w500" | "w780" | "w1280" = "w500"
): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  return `https://image.tmdb.org/t/p/${size}${path.startsWith("/") ? path : `/${path}`}`;
}
