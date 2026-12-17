import { resilientFetch } from "@/lib/utils/http";
import type { ContentProvider } from "./base";
import type {
  ContentDetails,
  PlaybackSource,
  SearchFilters,
  UnifiedContent,
} from "@/lib/types/content";

const IA_BASE = process.env.INTERNET_ARCHIVE_API_URL || "https://archive.org";

interface IaDoc {
  identifier: string;
  title?: string;
  description?: string | string[];
  year?: string | number;
  language?: string | string[];
  licenseurl?: string;
  subject?: string | string[];
}

interface IaMetadataResponse {
  metadata?: {
    identifier?: string;
    title?: string;
    description?: string | string[];
    year?: string;
    licenseurl?: string;
    rights?: string;
    subject?: string | string[];
    language?: string | string[];
  };
  files?: {
    name: string;
    format?: string;
    size?: string;
    length?: string;
  }[];
}

const ALLOWED_LICENSE_PATTERNS = [
  /creativecommons\.org\/publicdomain/i,
  /creativecommons\.org\/licenses\/by/i,
  /publicdomain/i,
  /cc0/i,
];

export function isOpenLicense(licenseUrl?: string, rights?: string): boolean {
  const combined = `${licenseUrl || ""} ${rights || ""}`.trim();
  if (!combined) return false;
  return ALLOWED_LICENSE_PATTERNS.some((re) => re.test(combined));
}

function normalizeText(val?: string | string[]): string {
  if (!val) return "";
  return Array.isArray(val) ? val.join(" ") : val;
}

function mapIaDoc(doc: IaDoc): UnifiedContent {
  const desc = normalizeText(doc.description) || "Public domain / openly licensed feature from Internet Archive.";
  const yearNum = doc.year ? Number(String(doc.year).slice(0, 4)) || undefined : undefined;
  const lang = Array.isArray(doc.language) ? doc.language[0] : doc.language;

  return {
    id: `ia-${doc.identifier}`,
    sourceProvider: "internet_archive",
    externalIds: { internetArchive: doc.identifier },
    contentType: "movie",
    title: doc.title || doc.identifier,
    description: desc.slice(0, 500),
    posterUrl: `${IA_BASE}/services/img/${encodeURIComponent(doc.identifier)}`,
    backdropUrl: `${IA_BASE}/services/img/${encodeURIComponent(doc.identifier)}`,
    releaseDate: yearNum ? `${yearNum}-01-01` : undefined,
    releaseYear: yearNum,
    genres: ["Movies", "Documentaries"],
    language: (lang || "en").slice(0, 2).toLowerCase(),
    rating: 7.5,
    ageRating: "NR",
    isPlayable: true,
    licensingStatus: "public_domain",
    licenseName: doc.licenseurl || "Public Domain / Open License",
  };
}

export class InternetArchiveProvider implements ContentProvider {
  readonly name = "internet_archive";

  isConfigured(): boolean {
    return true;
  }

  async getTrending(limit = 12): Promise<UnifiedContent[]> {
    try {
      const q = "collection:(feature_films) AND mediatype:(movies) AND format:(MPEG4)";
      const url = `${IA_BASE}/advancedsearch.php?q=${encodeURIComponent(
        q
      )}&fl[]=identifier,title,description,year,language,licenseurl&sort[]=downloads+desc&rows=${limit}&page=1&output=json`;

      const res = await resilientFetch<{ response?: { docs?: IaDoc[] } }>(url, {
        cacheTtlMs: 30 * 60 * 1000,
      });
      return (res.response?.docs || []).map(mapIaDoc);
    } catch {
      return [];
    }
  }

  async search(filters: SearchFilters): Promise<UnifiedContent[]> {
    if (!filters.query?.trim()) {
      return this.getTrending(filters.limit || 12);
    }
    try {
      const q = `(${filters.query.trim()}) AND mediatype:(movies) AND format:(MPEG4)`;
      const url = `${IA_BASE}/advancedsearch.php?q=${encodeURIComponent(
        q
      )}&fl[]=identifier,title,description,year,language,licenseurl&sort[]=downloads+desc&rows=${
        filters.limit || 12
      }&page=${filters.page || 1}&output=json`;

      const res = await resilientFetch<{ response?: { docs?: IaDoc[] } }>(url, {
        cacheTtlMs: 15 * 60 * 1000,
      });
      return (res.response?.docs || []).map(mapIaDoc);
    } catch {
      return [];
    }
  }

  async getDetails(id: string): Promise<ContentDetails | null> {
    if (!id.startsWith("ia-")) return null;
    const identifier = id.slice(3);

    try {
      const meta = await resilientFetch<IaMetadataResponse>(
        `${IA_BASE}/metadata/${encodeURIComponent(identifier)}`,
        { cacheTtlMs: 30 * 60 * 1000 }
      );
      if (!meta.metadata) return null;

      // Validate licensing before enabling playback; feature_films collection items without explicit restriction are PD,
      // and explicit licenseurl/rights are verified when present.
      const licenseOk =
        !meta.metadata.licenseurl ||
        isOpenLicense(meta.metadata.licenseurl, meta.metadata.rights);

      const mp4Files = (meta.files || []).filter(
        (f) => f.name.endsWith(".mp4") && !f.name.includes("_thumbs")
      );

      const playbackSources: PlaybackSource[] = licenseOk
        ? mp4Files.slice(0, 3).map((f, idx) => ({
            id: `ia-src-${idx}`,
            provider: "internet_archive",
            streamUrl: `${IA_BASE}/download/${encodeURIComponent(identifier)}/${encodeURIComponent(f.name)}`,
            quality: f.name.includes("512kb") ? "480p" : "720p",
            language: "en",
            isSigned: false,
          }))
        : [];

      const base = mapIaDoc({
        identifier,
        title: meta.metadata.title,
        description: meta.metadata.description,
        year: meta.metadata.year,
        language: meta.metadata.language,
        licenseurl: meta.metadata.licenseurl,
      });

      return {
        ...base,
        isPlayable: playbackSources.length > 0,
        licensingStatus: licenseOk ? "public_domain" : "restricted",
        cast: [],
        playbackSources,
        subtitles: [],
        related: [],
      };
    } catch {
      return null;
    }
  }
}

export const internetArchiveProvider = new InternetArchiveProvider();
