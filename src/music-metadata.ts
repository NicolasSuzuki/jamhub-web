export type ExternalMusicIds = {
  recordingMbid: string;
  isrcs: readonly string[];
};

export type MusicProvenance<Source extends string, License extends string | null = null> = {
  source: Source;
  queriedAt: string;
  license: License;
};

export type RecordingMetadata = {
  identifiers: ExternalMusicIds;
  title: string;
  artist: string | null;
  version: string | null;
  durationMs: number | null;
  firstReleaseYear: number | null;
  firstReleaseDate: string | null;
  album: {title: string; editionTitle: string; editionMbid: string;
    editionYear: number | null; editionDate: string | null} | null;
  provenance: MusicProvenance<'musicbrainz', 'CC0-1.0'>;
  communityGenres: {
    names: readonly string[];
    provenance: MusicProvenance<'musicbrainz', 'CC-BY-NC-SA-3.0'>;
  } | null;
};

export type StoredMusicMetadata = Pick<RecordingMetadata, 'identifiers' | 'title' | 'version' |
  'durationMs' | 'firstReleaseYear' | 'firstReleaseDate' | 'album' | 'provenance'> & {
  artist: string;
  confirmation:
    | {by: 'mbid' | 'isrc' | 'title-artist'}
    | {by: 'user'; confirmedAt: string};
  updatedAt: string;
};

export function musicReleaseDate(date?: string) {
  if (typeof date !== 'string' || !/^(?!0000)\d{4}(?:-(?:0[1-9]|1[0-2])(?:-(?:0[1-9]|[12]\d|3[01]))?)?$/.test(date)) return null;
  if (date.length === 10 && new Date(date).toISOString().slice(0, 10) !== date) return null;
  return date;
}

export type RecordingCandidate = {
  mbid: string;
  title: string;
  artist: string | null;
  version: string | null;
  durationMs: number | null;
};

export type RecordingConfirmation =
  | {by: 'mbid' | 'isrc' | 'title-artist'; recording: RecordingMetadata}
  | {by: 'user'; recording: RecordingMetadata; confirmedAt: string};

export type RecordingIdentification =
  | {status: 'confirmed'; confirmation: RecordingConfirmation}
  | {status: 'ambiguous'; candidates: readonly RecordingCandidate[]; incomplete: boolean}
  | {status: 'not-found'};

type MusicLookupOrigin =
  | {origin: 'independent'}
  | {origin: 'spotify'; authorization: 'verified' | 'unverified'};

export type MusicLookup = MusicLookupOrigin & (
  | {by: 'mbid'; mbid: string}
  | {by: 'isrc'; isrc: string}
  | {by: 'title-artist'; title: string; artist: string}
);

export interface ListenBrainzMetadataReader {
  popularity(recordingMbid: string, signal?: AbortSignal): Promise<{
    listens: number | null;
    listeners: number | null;
    provenance: MusicProvenance<'listenbrainz', 'CC0-1.0'>;
  } | null>;
}

export interface ReccoBeatsMetadataReader {
  audioFeatures(ids: ExternalMusicIds, signal?: AbortSignal): Promise<{
    tempo: number | null;
    key: number | null;
    mode: 0 | 1 | null;
    provenance: MusicProvenance<'reccobeats'>;
  } | null>;
}
