import "dotenv/config";
import { config as loadEnv } from "dotenv";
import path from "path";

loadEnv({ path: path.resolve(process.cwd(), ".env.local") });

import {
  Client,
  TablesDB,
  Storage,
  Permission,
  Role,
  TablesDBIndexType,
  Compression,
} from "node-appwrite";
import { APPWRITE_CONFIG } from "../lib/appwrite/config";

const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT!;
const projectId = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID!;
const apiKey = process.env.APPWRITE_API_KEY!;
const databaseId = APPWRITE_CONFIG.databaseId;

if (!endpoint || !projectId || !apiKey) {
  console.error("Missing NEXT_PUBLIC_APPWRITE_ENDPOINT, NEXT_PUBLIC_APPWRITE_PROJECT_ID, or APPWRITE_API_KEY");
  process.exit(1);
}

const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(apiKey);
const tablesDB = new TablesDB(client);
const storage = new Storage(client);

type ColumnDef =
  | { type: "string"; key: string; size: number; required?: boolean; default?: string; array?: boolean }
  | { type: "text"; key: string; required?: boolean; default?: string }
  | { type: "integer"; key: string; required?: boolean; min?: number; max?: number; default?: number }
  | { type: "float"; key: string; required?: boolean; min?: number; max?: number; default?: number }
  | { type: "boolean"; key: string; required?: boolean; default?: boolean }
  | { type: "datetime"; key: string; required?: boolean; default?: string }
  | { type: "url"; key: string; required?: boolean; default?: string }
  | { type: "email"; key: string; required?: boolean; default?: string }
  | { type: "enum"; key: string; elements: string[]; required?: boolean; default?: string };

interface IndexDef {
  key: string;
  type: TablesDBIndexType;
  columns: string[];
}

interface TableDef {
  id: string;
  name: string;
  permissions: string[];
  rowSecurity: boolean;
  columns: ColumnDef[];
  indexes?: IndexDef[];
}

const PUBLIC_READ_PERMS = [
  Permission.read(Role.any()),
  Permission.create(Role.team("admin")),
  Permission.update(Role.team("admin")),
  Permission.delete(Role.team("admin")),
];

const USER_SCOPED_PERMS = [
  Permission.read(Role.users()),
  Permission.create(Role.users()),
  Permission.update(Role.users()),
  Permission.delete(Role.users()),
];

const ADMIN_ONLY_PERMS = [
  Permission.read(Role.team("admin")),
  Permission.create(Role.team("admin")),
  Permission.update(Role.team("admin")),
  Permission.delete(Role.team("admin")),
];

const TABLES: TableDef[] = [
  {
    id: APPWRITE_CONFIG.tables.usersProfiles,
    name: "Users Profiles",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "email", key: "email", required: true },
      { type: "string", key: "displayName", size: 120, required: true },
      { type: "url", key: "avatarUrl", required: false },
      { type: "enum", key: "role", elements: ["user", "moderator", "admin"], required: false, default: "user" },
      { type: "string", key: "country", size: 8, required: false, default: "US" },
      { type: "string", key: "preferredLanguages", size: 128, required: false, array: true },
      { type: "boolean", key: "notificationsEnabled", required: false, default: true },
      { type: "string", key: "activeProfileId", size: 64, required: false },
      { type: "datetime", key: "createdAt", required: true },
    ],
    indexes: [{ key: "idx_user_id", type: TablesDBIndexType.Unique, columns: ["userId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.viewingProfiles,
    name: "Viewing Profiles",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "string", key: "name", size: 64, required: true },
      { type: "url", key: "avatarUrl", required: false },
      { type: "boolean", key: "isKids", required: false, default: false },
      { type: "string", key: "maxAgeRating", size: 16, required: false, default: "R" },
      { type: "string", key: "pinHash", size: 128, required: false },
      { type: "string", key: "preferredLanguage", size: 16, required: false, default: "en" },
      { type: "datetime", key: "createdAt", required: true },
    ],
    indexes: [{ key: "idx_vp_user", type: TablesDBIndexType.Key, columns: ["userId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.contentCatalog,
    name: "Content Catalog",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "internalId", size: 96, required: true },
      { type: "string", key: "externalIds", size: 512, required: false },
      { type: "enum", key: "contentType", elements: ["movie", "series", "anime", "tv", "documentary"], required: true },
      { type: "string", key: "title", size: 256, required: true },
      { type: "string", key: "originalTitle", size: 256, required: false },
      { type: "text", key: "description", required: false },
      { type: "url", key: "posterUrl", required: false },
      { type: "url", key: "backdropUrl", required: false },
      { type: "string", key: "releaseDate", size: 32, required: false },
      { type: "string", key: "genres", size: 64, required: false, array: true },
      { type: "string", key: "language", size: 32, required: false, default: "en" },
      { type: "float", key: "rating", required: false, min: 0, max: 10, default: 0 },
      { type: "integer", key: "runtime", required: false, min: 0, default: 0 },
      { type: "string", key: "ageRating", size: 16, required: false, default: "PG-13" },
      { type: "string", key: "providerInfo", size: 1024, required: false },
      { type: "boolean", key: "isPlayable", required: false, default: false },
      { type: "boolean", key: "isFeatured", required: false, default: false },
      { type: "boolean", key: "isPremium", required: false, default: false },
      { type: "enum", key: "licensingStatus", elements: ["public_domain", "licensed", "metadata_only", "restricted"], required: false, default: "metadata_only" },
      { type: "string", key: "geoAvailability", size: 16, required: false, array: true },
      { type: "datetime", key: "lastSyncedAt", required: false },
    ],
    indexes: [
      { key: "idx_cc_internal_id", type: TablesDBIndexType.Unique, columns: ["internalId"] },
      { key: "idx_cc_type", type: TablesDBIndexType.Key, columns: ["contentType"] },
      { key: "idx_cc_playable", type: TablesDBIndexType.Key, columns: ["isPlayable"] },
      { key: "idx_cc_featured", type: TablesDBIndexType.Key, columns: ["isFeatured"] },
    ],
  },
  {
    id: APPWRITE_CONFIG.tables.contentSources,
    name: "Content Sources",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "episodeId", size: 96, required: false },
      { type: "enum", key: "provider", elements: ["internet_archive", "mux", "cloudflare_stream", "hls", "dash", "mp4", "youtube"], required: true },
      { type: "url", key: "streamUrl", required: true },
      { type: "string", key: "quality", size: 16, required: false, default: "1080p" },
      { type: "string", key: "language", size: 16, required: false, default: "en" },
      { type: "boolean", key: "isSigned", required: false, default: false },
      { type: "boolean", key: "isActive", required: false, default: true },
      { type: "integer", key: "introStartSec", required: false, min: 0 },
      { type: "integer", key: "introEndSec", required: false, min: 0 },
      { type: "integer", key: "recapStartSec", required: false, min: 0 },
      { type: "integer", key: "recapEndSec", required: false, min: 0 },
      { type: "datetime", key: "expiresAt", required: false },
    ],
    indexes: [{ key: "idx_cs_content", type: TablesDBIndexType.Key, columns: ["contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.movies,
    name: "Movies",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "tmdbId", size: 32, required: false },
      { type: "string", key: "imdbId", size: 32, required: false },
      { type: "float", key: "imdbRating", required: false },
      { type: "string", key: "director", size: 128, required: false },
      { type: "string", key: "tagline", size: 256, required: false },
      { type: "string", key: "awards", size: 256, required: false },
    ],
    indexes: [{ key: "idx_mov_content", type: TablesDBIndexType.Unique, columns: ["contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.tvShows,
    name: "TV Shows",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "tmdbId", size: 32, required: false },
      { type: "string", key: "tvmazeId", size: 32, required: false },
      { type: "integer", key: "totalSeasons", required: false, default: 1 },
      { type: "integer", key: "totalEpisodes", required: false, default: 0 },
      { type: "string", key: "status", size: 32, required: false },
      { type: "string", key: "network", size: 64, required: false },
    ],
    indexes: [{ key: "idx_tv_content", type: TablesDBIndexType.Unique, columns: ["contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.anime,
    name: "Anime",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "anilistId", size: 32, required: false },
      { type: "string", key: "malId", size: 32, required: false },
      { type: "string", key: "season", size: 32, required: false },
      { type: "integer", key: "seasonYear", required: false },
      { type: "integer", key: "episodesCount", required: false },
      { type: "string", key: "studio", size: 128, required: false },
      { type: "datetime", key: "nextAiringAt", required: false },
    ],
    indexes: [{ key: "idx_ani_content", type: TablesDBIndexType.Unique, columns: ["contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.seasons,
    name: "Seasons",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "integer", key: "seasonNumber", required: true },
      { type: "string", key: "title", size: 128, required: true },
      { type: "text", key: "overview", required: false },
      { type: "url", key: "posterUrl", required: false },
      { type: "string", key: "airDate", size: 32, required: false },
      { type: "integer", key: "episodeCount", required: false, default: 0 },
    ],
    indexes: [{ key: "idx_sea_content", type: TablesDBIndexType.Key, columns: ["contentId", "seasonNumber"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.episodes,
    name: "Episodes",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "integer", key: "seasonNumber", required: true },
      { type: "integer", key: "episodeNumber", required: true },
      { type: "string", key: "title", size: 256, required: true },
      { type: "text", key: "description", required: false },
      { type: "url", key: "thumbnailUrl", required: false },
      { type: "string", key: "releaseDate", size: 32, required: false },
      { type: "integer", key: "runtime", required: false, default: 0 },
    ],
    indexes: [{ key: "idx_ep_content", type: TablesDBIndexType.Key, columns: ["contentId", "seasonNumber", "episodeNumber"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.genres,
    name: "Genres & Categories",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "slug", size: 64, required: true },
      { type: "string", key: "name", size: 64, required: true },
      { type: "enum", key: "kind", elements: ["genre", "category", "region", "collection"], required: true },
      { type: "integer", key: "sortOrder", required: false, default: 0 },
      { type: "boolean", key: "isActive", required: false, default: true },
    ],
    indexes: [{ key: "idx_genre_slug", type: TablesDBIndexType.Unique, columns: ["slug"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.watchlists,
    name: "Watchlists",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "string", key: "profileId", size: 64, required: false },
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "contentType", size: 32, required: true },
      { type: "string", key: "title", size: 256, required: true },
      { type: "url", key: "posterUrl", required: false },
      { type: "datetime", key: "addedAt", required: true },
    ],
    indexes: [{ key: "idx_wl_user_content", type: TablesDBIndexType.Key, columns: ["userId", "contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.watchHistory,
    name: "Watch History",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "string", key: "profileId", size: 64, required: false },
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "contentType", size: 32, required: true },
      { type: "string", key: "title", size: 256, required: true },
      { type: "url", key: "posterUrl", required: false },
      { type: "integer", key: "seasonNumber", required: false },
      { type: "integer", key: "episodeNumber", required: false },
      { type: "boolean", key: "completed", required: false, default: false },
      { type: "datetime", key: "watchedAt", required: true },
    ],
    indexes: [{ key: "idx_wh_user", type: TablesDBIndexType.Key, columns: ["userId", "watchedAt"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.playbackProgress,
    name: "Playback Progress",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "string", key: "profileId", size: 64, required: false },
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "integer", key: "seasonNumber", required: false, default: 0 },
      { type: "integer", key: "episodeNumber", required: false, default: 0 },
      { type: "integer", key: "positionSec", required: false, default: 0 },
      { type: "integer", key: "durationSec", required: false, default: 0 },
      { type: "float", key: "percentage", required: false, default: 0 },
      { type: "datetime", key: "updatedAt", required: true },
    ],
    indexes: [{ key: "idx_pp_user_content", type: TablesDBIndexType.Key, columns: ["userId", "contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.userRatings,
    name: "User Ratings",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "integer", key: "rating", required: true, min: 1, max: 10 },
      { type: "text", key: "review", required: false },
      { type: "datetime", key: "updatedAt", required: true },
    ],
    indexes: [{ key: "idx_ur_user_content", type: TablesDBIndexType.Key, columns: ["userId", "contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.favorites,
    name: "Favorites",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "contentType", size: 32, required: true },
      { type: "string", key: "title", size: 256, required: true },
      { type: "url", key: "posterUrl", required: false },
      { type: "datetime", key: "createdAt", required: true },
    ],
    indexes: [{ key: "idx_fav_user", type: TablesDBIndexType.Key, columns: ["userId", "contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.recommendations,
    name: "Recommendations",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "float", key: "score", required: true },
      { type: "string", key: "reason", size: 128, required: false },
      { type: "datetime", key: "generatedAt", required: true },
    ],
    indexes: [{ key: "idx_rec_user", type: TablesDBIndexType.Key, columns: ["userId", "score"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.subtitles,
    name: "Subtitles",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "episodeId", size: 96, required: false },
      { type: "string", key: "language", size: 16, required: true },
      { type: "string", key: "label", size: 64, required: true },
      { type: "url", key: "fileUrl", required: true },
      { type: "enum", key: "format", elements: ["vtt", "srt"], required: false, default: "vtt" },
    ],
    indexes: [{ key: "idx_sub_content", type: TablesDBIndexType.Key, columns: ["contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.streamingProviders,
    name: "Streaming Providers",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "providerId", size: 64, required: true },
      { type: "string", key: "name", size: 64, required: true },
      { type: "url", key: "logoUrl", required: false },
      { type: "url", key: "websiteUrl", required: false },
      { type: "string", key: "regions", size: 16, required: false, array: true },
      { type: "boolean", key: "isActive", required: false, default: true },
    ],
    indexes: [{ key: "idx_sp_id", type: TablesDBIndexType.Unique, columns: ["providerId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.subscriptions,
    name: "Subscriptions",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "enum", key: "plan", elements: ["free", "premium_monthly", "premium_annual"], required: false, default: "free" },
      { type: "enum", key: "status", elements: ["active", "canceled", "past_due", "trialing"], required: false, default: "active" },
      { type: "enum", key: "gateway", elements: ["none", "stripe", "razorpay"], required: false, default: "none" },
      { type: "string", key: "externalSubscriptionId", size: 128, required: false },
      { type: "datetime", key: "currentPeriodEnd", required: false },
      { type: "datetime", key: "updatedAt", required: true },
    ],
    indexes: [{ key: "idx_sub_user", type: TablesDBIndexType.Unique, columns: ["userId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.notifications,
    name: "Notifications",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "string", key: "title", size: 128, required: true },
      { type: "string", key: "message", size: 512, required: true },
      { type: "string", key: "link", size: 256, required: false },
      { type: "boolean", key: "isRead", required: false, default: false },
      { type: "datetime", key: "createdAt", required: true },
    ],
    indexes: [{ key: "idx_notif_user", type: TablesDBIndexType.Key, columns: ["userId", "isRead"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.contentReports,
    name: "Content Reports",
    permissions: USER_SCOPED_PERMS,
    rowSecurity: true,
    columns: [
      { type: "string", key: "userId", size: 64, required: true },
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "reason", size: 128, required: true },
      { type: "text", key: "details", required: false },
      { type: "enum", key: "status", elements: ["open", "reviewing", "resolved", "dismissed"], required: false, default: "open" },
      { type: "datetime", key: "createdAt", required: true },
    ],
    indexes: [{ key: "idx_rep_status", type: TablesDBIndexType.Key, columns: ["status"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.contentLicenses,
    name: "Content Licenses",
    permissions: PUBLIC_READ_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "contentId", size: 96, required: true },
      { type: "string", key: "licenseName", size: 128, required: true },
      { type: "url", key: "licenseUrl", required: false },
      { type: "string", key: "rightsHolder", size: 128, required: false },
      { type: "boolean", key: "embeddingAllowed", required: false, default: true },
      { type: "boolean", key: "redistributionAllowed", required: false, default: false },
      { type: "datetime", key: "verifiedAt", required: true },
    ],
    indexes: [{ key: "idx_lic_content", type: TablesDBIndexType.Unique, columns: ["contentId"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.apiCache,
    name: "API Cache",
    permissions: ADMIN_ONLY_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "cacheKey", size: 160, required: true },
      { type: "string", key: "provider", size: 32, required: true },
      { type: "text", key: "payload", required: true },
      { type: "datetime", key: "expiresAt", required: true },
    ],
    indexes: [{ key: "idx_cache_key", type: TablesDBIndexType.Unique, columns: ["cacheKey"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.syncJobs,
    name: "Sync Jobs",
    permissions: ADMIN_ONLY_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "jobType", size: 64, required: true },
      { type: "enum", key: "status", elements: ["running", "completed", "failed"], required: true },
      { type: "integer", key: "itemsProcessed", required: false, default: 0 },
      { type: "string", key: "errorMessage", size: 512, required: false },
      { type: "datetime", key: "startedAt", required: true },
      { type: "datetime", key: "finishedAt", required: false },
    ],
    indexes: [{ key: "idx_sync_started", type: TablesDBIndexType.Key, columns: ["startedAt"] }],
  },
  {
    id: APPWRITE_CONFIG.tables.adminLogs,
    name: "Admin Logs",
    permissions: ADMIN_ONLY_PERMS,
    rowSecurity: false,
    columns: [
      { type: "string", key: "actorUserId", size: 64, required: true },
      { type: "string", key: "action", size: 128, required: true },
      { type: "string", key: "targetId", size: 96, required: false },
      { type: "text", key: "metadata", required: false },
      { type: "datetime", key: "createdAt", required: true },
    ],
    indexes: [{ key: "idx_log_created", type: TablesDBIndexType.Key, columns: ["createdAt"] }],
  },
];

const BUCKETS = [
  { id: APPWRITE_CONFIG.buckets.avatars, name: "User Avatars", maxFileSize: 5 * 1024 * 1024, extensions: ["jpg", "jpeg", "png", "webp"] },
  { id: APPWRITE_CONFIG.buckets.profileImages, name: "Profile Images", maxFileSize: 5 * 1024 * 1024, extensions: ["jpg", "jpeg", "png", "webp"] },
  { id: APPWRITE_CONFIG.buckets.posters, name: "Custom Posters", maxFileSize: 10 * 1024 * 1024, extensions: ["jpg", "jpeg", "png", "webp"] },
  { id: APPWRITE_CONFIG.buckets.subtitles, name: "Subtitle Files", maxFileSize: 2 * 1024 * 1024, extensions: ["vtt", "srt"] },
  { id: APPWRITE_CONFIG.buckets.assets, name: "Platform Assets", maxFileSize: 20 * 1024 * 1024, extensions: ["jpg", "jpeg", "png", "webp", "svg"] },
  { id: APPWRITE_CONFIG.buckets.banners, name: "Promotional Banners", maxFileSize: 15 * 1024 * 1024, extensions: ["jpg", "jpeg", "png", "webp"] },
];

async function ensureDatabase() {
  try {
    await tablesDB.get({ databaseId });
    console.log(`✓ Database "${databaseId}" exists`);
  } catch {
    await tablesDB.create({ databaseId, name: "CharmShow OTT Database", enabled: true });
    console.log(`+ Created database "${databaseId}"`);
  }
}

async function createColumn(tableId: string, col: ColumnDef) {
  try {
    switch (col.type) {
      case "string":
        await tablesDB.createStringColumn({
          databaseId,
          tableId,
          key: col.key,
          size: col.size,
          required: Boolean(col.required),
          xdefault: col.default,
          array: Boolean(col.array),
        });
        break;
      case "text":
        await tablesDB.createTextColumn({
          databaseId,
          tableId,
          key: col.key,
          required: Boolean(col.required),
          xdefault: col.default,
        });
        break;
      case "integer":
        await tablesDB.createIntegerColumn({
          databaseId,
          tableId,
          key: col.key,
          required: Boolean(col.required),
          min: col.min,
          max: col.max,
          xdefault: col.default,
        });
        break;
      case "float":
        await tablesDB.createFloatColumn({
          databaseId,
          tableId,
          key: col.key,
          required: Boolean(col.required),
          min: col.min,
          max: col.max,
          xdefault: col.default,
        });
        break;
      case "boolean":
        await tablesDB.createBooleanColumn({
          databaseId,
          tableId,
          key: col.key,
          required: Boolean(col.required),
          xdefault: col.default,
        });
        break;
      case "datetime":
        await tablesDB.createDatetimeColumn({
          databaseId,
          tableId,
          key: col.key,
          required: Boolean(col.required),
          xdefault: col.default,
        });
        break;
      case "url":
        await tablesDB.createUrlColumn({
          databaseId,
          tableId,
          key: col.key,
          required: Boolean(col.required),
          xdefault: col.default,
        });
        break;
      case "email":
        await tablesDB.createEmailColumn({
          databaseId,
          tableId,
          key: col.key,
          required: Boolean(col.required),
          xdefault: col.default,
        });
        break;
      case "enum":
        await tablesDB.createEnumColumn({
          databaseId,
          tableId,
          key: col.key,
          elements: col.elements,
          required: Boolean(col.required),
          xdefault: col.default,
        });
        break;
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    if (!msg.includes("already exists")) {
      console.warn(`  ! Column ${tableId}.${col.key}: ${msg}`);
    }
  }
}

async function ensureTables() {
  for (const table of TABLES) {
    let existed = false;
    try {
      await tablesDB.getTable({ databaseId, tableId: table.id });
      existed = true;
      console.log(`✓ Table "${table.id}" exists`);
    } catch {
      await tablesDB.createTable({
        databaseId,
        tableId: table.id,
        name: table.name,
        permissions: table.permissions,
        rowSecurity: table.rowSecurity,
        enabled: true,
      });
      console.log(`+ Created table "${table.id}"`);
    }

    if (!existed) {
      for (const col of table.columns) {
        await createColumn(table.id, col);
      }
      // Wait briefly for Appwrite column provisioning before creating indexes
      await new Promise((r) => setTimeout(r, 1200));
      for (const idx of table.indexes || []) {
        try {
          await tablesDB.createIndex({
            databaseId,
            tableId: table.id,
            key: idx.key,
            type: idx.type,
            columns: idx.columns,
          });
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : String(err);
          if (!msg.includes("already exists")) {
            console.warn(`  ! Index ${table.id}.${idx.key}: ${msg}`);
          }
        }
      }
    } else {
      // Ensure any missing columns on existing tables are created
      const existingCols = await tablesDB.listColumns({ databaseId, tableId: table.id });
      const existingKeys = new Set(existingCols.columns.map((c: { key: string }) => c.key));
      for (const col of table.columns) {
        if (!existingKeys.has(col.key)) {
          await createColumn(table.id, col);
        }
      }
    }
  }
}

async function ensureBuckets() {
  for (const b of BUCKETS) {
    try {
      await storage.getBucket({ bucketId: b.id });
      console.log(`✓ Bucket "${b.id}" exists`);
    } catch {
      try {
        await storage.createBucket({
          bucketId: b.id,
          name: b.name,
          permissions: [
            Permission.read(Role.any()),
            Permission.create(Role.users()),
            Permission.update(Role.users()),
            Permission.delete(Role.users()),
          ],
          fileSecurity: true,
          enabled: true,
          maximumFileSize: b.maxFileSize,
          allowedFileExtensions: b.extensions,
          compression: Compression.Gzip,
          encryption: true,
          antivirus: true,
        });
        console.log(`+ Created bucket "${b.id}"`);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        console.warn(`  ! Bucket "${b.id}" skipped (${msg})`);
      }
    }
  }
}

async function seedCategoriesAndSampleVideos() {
  const categories = [
    { slug: "movies", name: "Movies", kind: "category", sortOrder: 1 },
    { slug: "anime", name: "Anime", kind: "category", sortOrder: 2 },
    { slug: "web-series", name: "Web Series", kind: "category", sortOrder: 3 },
    { slug: "tv-shows", name: "TV Shows", kind: "category", sortOrder: 4 },
    { slug: "hollywood", name: "Hollywood", kind: "region", sortOrder: 5 },
    { slug: "bollywood", name: "Bollywood", kind: "region", sortOrder: 6 },
    { slug: "south-indian", name: "South Indian Movies", kind: "region", sortOrder: 7 },
    { slug: "korean-dramas", name: "Korean Dramas", kind: "region", sortOrder: 8 },
    { slug: "japanese-anime", name: "Japanese Anime", kind: "region", sortOrder: 9 },
    { slug: "chinese-dramas", name: "Chinese Dramas", kind: "region", sortOrder: 10 },
    { slug: "documentaries", name: "Documentaries", kind: "genre", sortOrder: 11 },
    { slug: "animated", name: "Animated Movies", kind: "genre", sortOrder: 12 },
    { slug: "action", name: "Action", kind: "genre", sortOrder: 13 },
    { slug: "adventure", name: "Adventure", kind: "genre", sortOrder: 14 },
    { slug: "horror", name: "Horror", kind: "genre", sortOrder: 15 },
    { slug: "thriller", name: "Thriller", kind: "genre", sortOrder: 16 },
    { slug: "comedy", name: "Comedy", kind: "genre", sortOrder: 17 },
    { slug: "romance", name: "Romance", kind: "genre", sortOrder: 18 },
    { slug: "sci-fi", name: "Science Fiction", kind: "genre", sortOrder: 19 },
    { slug: "fantasy", name: "Fantasy", kind: "genre", sortOrder: 20 },
  ];

  for (const cat of categories) {
    try {
      await tablesDB.upsertRow({
        databaseId,
        tableId: APPWRITE_CONFIG.tables.genres,
        rowId: cat.slug,
        data: { ...cat, isActive: true },
      });
    } catch {
      // ignore if already exists
    }
  }

  // Openly licensed / Public Domain sample videos for development & testing
  const samples = [
    {
      internalId: "ia-night-of-the-living-dead",
      externalIds: JSON.stringify({ internetArchive: "night_of_the_living_dead" }),
      contentType: "movie",
      title: "Night of the Living Dead",
      originalTitle: "Night of the Living Dead",
      description:
        "A ragtag group of Pennsylvanians barricade themselves in an old farmhouse to remain safe from a horde of flesh-eating ghouls that are ravaging the East Coast.",
      posterUrl: "https://archive.org/services/img/night_of_the_living_dead",
      backdropUrl: "https://archive.org/services/img/night_of_the_living_dead",
      releaseDate: "1968-10-01",
      genres: ["Horror", "Thriller"],
      language: "en",
      rating: 7.8,
      runtime: 96,
      ageRating: "NR",
      isPlayable: true,
      isFeatured: true,
      isPremium: false,
      licensingStatus: "public_domain",
      geoAvailability: ["GLOBAL"],
      streamUrl: "https://archive.org/download/night_of_the_living_dead/night_of_the_living_dead_512kb.mp4",
      provider: "internet_archive",
      licenseName: "Public Domain Mark 1.0",
      licenseUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
      rightsHolder: "Public Domain",
    },
    {
      internalId: "ia-his-girl-friday",
      externalIds: JSON.stringify({ internetArchive: "his_girl_friday" }),
      contentType: "movie",
      title: "His Girl Friday",
      originalTitle: "His Girl Friday",
      description:
        "A newspaper editor uses every trick in the book to keep his ace reporter ex-wife from remarrying and leaving the paper.",
      posterUrl: "https://archive.org/services/img/his_girl_friday",
      backdropUrl: "https://archive.org/services/img/his_girl_friday",
      releaseDate: "1940-01-18",
      genres: ["Comedy", "Romance"],
      language: "en",
      rating: 7.9,
      runtime: 92,
      ageRating: "PG",
      isPlayable: true,
      isFeatured: true,
      isPremium: false,
      licensingStatus: "public_domain",
      geoAvailability: ["GLOBAL"],
      streamUrl: "https://archive.org/download/his_girl_friday/his_girl_friday_512kb.mp4",
      provider: "internet_archive",
      licenseName: "Public Domain Mark 1.0",
      licenseUrl: "https://creativecommons.org/publicdomain/mark/1.0/",
      rightsHolder: "Public Domain",
    },
    {
      internalId: "ia-big-buck-bunny-hls",
      externalIds: JSON.stringify({ muxTest: "x36xhzz" }),
      contentType: "movie",
      title: "Big Buck Bunny (Open HLS Demo)",
      originalTitle: "Big Buck Bunny",
      description:
        "A large and lovable rabbit deals with three tiny bullies, led by a flying squirrel, who are determined to squelch his happiness. Openly licensed Blender Foundation short film served via adaptive HLS.",
      posterUrl: "https://archive.org/services/img/BigBuckBunny_124",
      backdropUrl: "https://archive.org/services/img/BigBuckBunny_124",
      releaseDate: "2008-05-30",
      genres: ["Animated Movies", "Comedy", "Adventure"],
      language: "en",
      rating: 7.4,
      runtime: 10,
      ageRating: "G",
      isPlayable: true,
      isFeatured: true,
      isPremium: false,
      licensingStatus: "licensed",
      geoAvailability: ["GLOBAL"],
      streamUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
      provider: "hls",
      licenseName: "Creative Commons Attribution 3.0",
      licenseUrl: "https://creativecommons.org/licenses/by/3.0/",
      rightsHolder: "Blender Foundation",
    },
  ];

  for (const item of samples) {
    try {
      await tablesDB.upsertRow({
        databaseId,
        tableId: APPWRITE_CONFIG.tables.contentCatalog,
        rowId: item.internalId,
        data: {
          internalId: item.internalId,
          externalIds: item.externalIds,
          contentType: item.contentType,
          title: item.title,
          originalTitle: item.originalTitle,
          description: item.description,
          posterUrl: item.posterUrl,
          backdropUrl: item.backdropUrl,
          releaseDate: item.releaseDate,
          genres: item.genres,
          language: item.language,
          rating: item.rating,
          runtime: item.runtime,
          ageRating: item.ageRating,
          providerInfo: JSON.stringify([{ name: item.provider, type: "free" }]),
          isPlayable: item.isPlayable,
          isFeatured: item.isFeatured,
          isPremium: item.isPremium,
          licensingStatus: item.licensingStatus,
          geoAvailability: item.geoAvailability,
          lastSyncedAt: new Date().toISOString(),
        },
      });

      await tablesDB.upsertRow({
        databaseId,
        tableId: APPWRITE_CONFIG.tables.contentSources,
        rowId: `${item.internalId}-src`,
        data: {
          contentId: item.internalId,
          provider: item.provider,
          streamUrl: item.streamUrl,
          quality: "1080p",
          language: "en",
          isSigned: false,
          isActive: true,
          introStartSec: 5,
          introEndSec: 25,
        },
      });

      await tablesDB.upsertRow({
        databaseId,
        tableId: APPWRITE_CONFIG.tables.contentLicenses,
        rowId: `${item.internalId}-lic`,
        data: {
          contentId: item.internalId,
          licenseName: item.licenseName,
          licenseUrl: item.licenseUrl,
          rightsHolder: item.rightsHolder,
          embeddingAllowed: true,
          redistributionAllowed: true,
          verifiedAt: new Date().toISOString(),
        },
      });
    } catch (err) {
      console.warn(`  ! Sample seed ${item.internalId}:`, err);
    }
  }
  console.log("✓ Seeded categories and openly-licensed sample streams");
}

async function main() {
  console.log("Initializing CharmShow Appwrite backend...");
  await ensureDatabase();
  await ensureTables();
  await ensureBuckets();
  await seedCategoriesAndSampleVideos();
  console.log("Appwrite setup complete!");
}

main().catch((err) => {
  console.error("Setup failed:", err);
  process.exit(1);
});
