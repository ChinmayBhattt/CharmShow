export const APPWRITE_CONFIG = {
  endpoint: process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://sgp.cloud.appwrite.io/v1",
  projectId: process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || "",
  databaseId: process.env.APPWRITE_DATABASE_ID || "charmshow_db",
  buckets: {
    avatars: process.env.APPWRITE_AVATARS_BUCKET_ID || "avatars",
    profileImages: "profile_images",
    posters: process.env.APPWRITE_POSTERS_BUCKET_ID || "posters",
    subtitles: process.env.APPWRITE_SUBTITLES_BUCKET_ID || "subtitles",
    assets: process.env.APPWRITE_ASSETS_BUCKET_ID || "platform_assets",
    banners: "promo_banners",
  },
  tables: {
    usersProfiles: "users_profiles",
    viewingProfiles: "viewing_profiles",
    contentCatalog: "content_catalog",
    contentSources: "content_sources",
    movies: "movies",
    tvShows: "tv_shows",
    anime: "anime",
    seasons: "seasons",
    episodes: "episodes",
    genres: "genres",
    watchlists: "watchlists",
    watchHistory: "watch_history",
    playbackProgress: "playback_progress",
    userRatings: "user_ratings",
    favorites: "favorites",
    recommendations: "recommendations",
    subtitles: "subtitles",
    streamingProviders: "streaming_providers",
    subscriptions: "subscriptions",
    notifications: "notifications",
    contentReports: "content_reports",
    contentLicenses: "content_licenses",
    apiCache: "api_cache",
    syncJobs: "sync_jobs",
    adminLogs: "admin_logs",
  },
} as const;

export const SESSION_COOKIE_NAME = "charmshow_session";
export const PROFILE_COOKIE_NAME = "charmshow_profile";

export function isAppwriteConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT &&
      process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID &&
      process.env.APPWRITE_API_KEY
  );
}
