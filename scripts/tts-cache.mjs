// Content-addressable cache for ElevenLabs text-to-speech.
// An entry's key is the SHA-256 of the exact request (endpoint, voice, output format and JSON body), so any
// change that could alter the audio produces a new key, and identical requests are never sent twice.
// Entry layout in `dir`: <hash>.mp3 (audio) and <hash>.json (metadata + alignment), written atomically,
// the JSON last, so an entry exists only when both files are complete.
import { createHash } from "node:crypto";
import { open, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";

export const CACHE_VERSION = 1;

/** ElevenLabs credits per character by model (estimates for reporting only). */
const CREDITS_PER_CHAR = { eleven_flash_v2: 0.5, eleven_flash_v2_5: 0.5, eleven_turbo_v2: 0.5, eleven_turbo_v2_5: 0.5 };
export const estimateCredits = (model, characters) => characters * (CREDITS_PER_CHAR[model] ?? 1);

/** Object keys in code-point order (insertion sort: the repository bans native sorting in scripts). */
function orderedKeys(object) {
  const keys = Object.keys(object).filter((k) => object[k] !== undefined);
  for (let i = 1; i < keys.length; i++) {
    for (let j = i; j > 0 && keys[j - 1] > keys[j]; j--) [keys[j - 1], keys[j]] = [keys[j], keys[j - 1]];
  }
  return keys;
}

/** JSON with recursively ordered object keys, so equal requests always serialise identically. */
export function canonicalJson(value) {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    return `{${orderedKeys(value)
      .map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

/**
 * Builds the exact text-to-speech request for one narration block. `context` holds the neighbouring block texts,
 * sent only when the voice config enables continuity (they change the audio, so they are part of the key).
 */
export function buildRequest(voice, text, context = {}) {
  const body = {
    text: text.normalize("NFC"),
    model_id: voice.model,
    seed: voice.seed,
    voice_settings: voice.settings,
    ...(voice.continuity ? { previous_text: context.previous, next_text: context.next } : {}),
  };
  return { endpoint: "text-to-speech/with-timestamps", voiceId: voice.id, outputFormat: voice.outputFormat, body };
}

export const requestHash = (request) =>
  createHash("sha256").update(canonicalJson({ v: CACHE_VERSION, ...request })).digest("hex");

const sha256 = (buffer) => createHash("sha256").update(buffer).digest("hex");
const paths = (dir, hash) => ({ mp3: join(dir, `${hash}.mp3`), meta: join(dir, `${hash}.json`), lock: join(dir, `${hash}.lock`) });

/** Returns the cached entry, or null if it is missing or fails its integrity check. */
export async function readEntry(dir, hash) {
  const p = paths(dir, hash);
  try {
    const meta = JSON.parse(await readFile(p.meta, "utf8"));
    const audio = await readFile(p.mp3);
    if (meta.hash !== hash || meta.mp3Sha256 !== sha256(audio)) return null;
    return meta;
  } catch {
    return null;
  }
}

async function writeAtomic(path, data) {
  const tmp = `${path}.${process.pid}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, path);
}

/** Stores audio + alignment under `hash` and returns the metadata entry. */
export async function writeEntry(dir, hash, request, audio, alignment, extra = {}) {
  const p = paths(dir, hash);
  const meta = {
    hash,
    cacheVersion: CACHE_VERSION,
    request,
    characters: request.body.text.length,
    durationSec: alignment.character_end_times_seconds.at(-1),
    mp3Sha256: sha256(audio),
    bytes: audio.length,
    ...extra,
    alignment,
  };
  await writeAtomic(p.mp3, audio);
  await writeAtomic(p.meta, JSON.stringify(meta, null, 1));
  return meta;
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };

/**
 * Cross-process mutual exclusion per hash: an exclusive lock file holds the owner's pid. Waiters poll until the
 * owner finishes; a lock whose owner died, or that is older than `staleMs`, is taken over.
 */
async function withLock(dir, hash, fn, { pollMs = 400, staleMs = 10 * 60_000 } = {}) {
  const { lock } = paths(dir, hash);
  for (;;) {
    try {
      const handle = await open(lock, "wx");
      await handle.writeFile(String(process.pid));
      await handle.close();
      try { return await fn(); } finally { await rm(lock, { force: true }); }
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      const [owner, info] = await Promise.all([readFile(lock, "utf8").catch(() => ""), stat(lock).catch(() => null)]);
      const pid = Number(owner);
      if (!info || (pid > 0 && !alive(pid)) || Date.now() - info.mtimeMs > staleMs) {
        await rm(lock, { force: true });
        continue;
      }
      await new Promise((resolve) => setTimeout(resolve, pollMs));
    }
  }
}

/**
 * Cache front-end. `synthesize(request)` performs the real API call and resolves to { audio: Buffer, alignment }.
 * Identical concurrent requests (in this process or across processes) result in a single synthesis.
 */
export function createTtsCache({ dir, synthesize, force = () => false, offline = false }) {
  const inflight = new Map();
  const stats = { hits: 0, misses: 0, forced: 0, savedCredits: 0, spentCredits: 0 };

  async function resolve(request, label) {
    const hash = requestHash(request);
    const credits = estimateCredits(request.body.model_id, request.body.text.length);
    const forced = force(label);
    if (!forced) {
      const cached = await readEntry(dir, hash);
      if (cached) { stats.hits++; stats.savedCredits += credits; return { entry: cached, status: "hit" }; }
    }
    if (offline) throw new Error(`Cache miss for "${label}" (${hash.slice(0, 12)}) and offline mode forbids ElevenLabs requests.`);
    return withLock(dir, hash, async () => {
      // Another process may have produced the entry while we waited for the lock.
      if (!forced) {
        const cached = await readEntry(dir, hash);
        if (cached) { stats.hits++; stats.savedCredits += credits; return { entry: cached, status: "hit" }; }
      }
      const { audio, alignment } = await synthesize(request);
      const entry = await writeEntry(dir, hash, request, audio, alignment);
      stats.misses++;
      if (forced) stats.forced++;
      stats.spentCredits += credits;
      return { entry, status: forced ? "forced" : "miss" };
    });
  }

  return {
    stats,
    get(request, label = "") {
      const hash = requestHash(request);
      if (!inflight.has(hash)) inflight.set(hash, resolve(request, label).finally(() => inflight.delete(hash)));
      return inflight.get(hash);
    },
  };
}
