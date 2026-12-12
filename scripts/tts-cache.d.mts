// Types for scripts/tts-cache.mjs.
export type Alignment = {
  characters: string[];
  character_start_times_seconds: number[];
  character_end_times_seconds: number[];
};
export type VoiceConfig = {
  id: string;
  model: string;
  seed: number;
  outputFormat: string;
  settings: Record<string, number | boolean>;
  continuity?: boolean;
};
export type TtsRequest = {
  endpoint: string;
  voiceId: string;
  outputFormat: string;
  body: { text: string; model_id: string; seed: number; voice_settings: Record<string, number | boolean>; previous_text?: string; next_text?: string };
};
export type CacheEntry = {
  hash: string;
  cacheVersion: number;
  request: TtsRequest;
  characters: number;
  durationSec: number;
  mp3Sha256: string;
  bytes: number;
  origin?: string;
  alignment: Alignment;
};
export type CacheStats = { hits: number; misses: number; forced: number; savedCredits: number; spentCredits: number };

export const CACHE_VERSION: number;
export function estimateCredits(model: string, characters: number): number;
export function canonicalJson(value: unknown): string;
export function buildRequest(voice: VoiceConfig, text: string, context?: { previous?: string; next?: string }): TtsRequest;
export function requestHash(request: TtsRequest): string;
export function readEntry(dir: string, hash: string): Promise<CacheEntry | null>;
export function writeEntry(dir: string, hash: string, request: TtsRequest, audio: Buffer, alignment: Alignment, extra?: Record<string, unknown>): Promise<CacheEntry>;
export function createTtsCache(options: {
  dir: string;
  synthesize: (request: TtsRequest) => Promise<{ audio: Buffer; alignment: Alignment }>;
  force?: (label: string) => boolean;
  offline?: boolean;
}): {
  stats: CacheStats;
  get(request: TtsRequest, label?: string): Promise<{ entry: CacheEntry; status: "hit" | "miss" | "forced" }>;
};
