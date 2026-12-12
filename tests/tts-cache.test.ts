import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildRequest, createTtsCache, readEntry, requestHash } from "../scripts/tts-cache.mjs";
import narration from "../src/narration.json";
import captions from "../src/generated/captions.json";

const voice = {
  id: "voice-1", model: "eleven_multilingual_v2", seed: 1986, outputFormat: "mp3_44100_128",
  settings: { stability: 0.55, similarity_boost: 0.8, style: 0.25, use_speaker_boost: true, speed: 1.08 },
  continuity: false,
};
const alignment = (text: string) => ({
  characters: [...text],
  character_start_times_seconds: [...text].map((_, i) => i * 0.05),
  character_end_times_seconds: [...text].map((_, i) => i * 0.05 + 0.05),
});
const fakeSynth = () => {
  const calls: string[] = [];
  const synthesize = async (request: { body: { text: string } }) => {
    calls.push(request.body.text);
    await new Promise((r) => setTimeout(r, 30));
    return { audio: Buffer.from(`audio:${request.body.text}`), alignment: alignment(request.body.text) };
  };
  return { calls, synthesize };
};

let dir = "";
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), "tts-cache-")); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

describe("request hashing", () => {
  it("is stable under key order and sensitive to every synthesis input", () => {
    const base = requestHash(buildRequest(voice, "Hello world."));
    const reordered = { ...voice, settings: { speed: 1.08, use_speaker_boost: true, style: 0.25, similarity_boost: 0.8, stability: 0.55 } };
    expect(requestHash(buildRequest(reordered, "Hello world."))).toBe(base);
    expect(requestHash(buildRequest(voice, "Hello world!"))).not.toBe(base);
    expect(requestHash(buildRequest({ ...voice, id: "voice-2" }, "Hello world."))).not.toBe(base);
    expect(requestHash(buildRequest({ ...voice, model: "eleven_v3" }, "Hello world."))).not.toBe(base);
    expect(requestHash(buildRequest({ ...voice, seed: 7 }, "Hello world."))).not.toBe(base);
    expect(requestHash(buildRequest({ ...voice, outputFormat: "mp3_22050_32" }, "Hello world."))).not.toBe(base);
    expect(requestHash(buildRequest({ ...voice, settings: { ...voice.settings, speed: 1 } }, "Hello world."))).not.toBe(base);
  });

  it("includes neighbouring text only when continuity is enabled", () => {
    const context = { previous: "Before.", next: "After." };
    expect(requestHash(buildRequest(voice, "Middle.", context))).toBe(requestHash(buildRequest(voice, "Middle.")));
    const linked = { ...voice, continuity: true };
    expect(requestHash(buildRequest(linked, "Middle.", context)))
      .not.toBe(requestHash(buildRequest(linked, "Middle.", { ...context, next: "Changed." })));
  });

  it("normalises Unicode so visually identical text shares an entry", () => {
    expect(requestHash(buildRequest(voice, "Café"))).toBe(requestHash(buildRequest(voice, "Café")));
  });
});

describe("cache behaviour", () => {
  it("synthesises a miss once, then serves hits with metadata and timestamps", async () => {
    const fake = fakeSynth();
    const cache = createTtsCache({ dir, synthesize: fake.synthesize });
    const request = buildRequest(voice, "One block.");
    const first = await cache.get(request, "a");
    const second = await cache.get(request, "a");
    expect([first.status, second.status]).toEqual(["miss", "hit"]);
    expect(fake.calls).toEqual(["One block."]);
    expect(second.entry.durationSec).toBeCloseTo(0.5);
    expect(second.entry.alignment.characters.join("")).toBe("One block.");
    expect(cache.stats).toMatchObject({ hits: 1, misses: 1, spentCredits: 10, savedCredits: 10 });
  });

  it("deduplicates identical concurrent requests within a process", async () => {
    const fake = fakeSynth();
    const cache = createTtsCache({ dir, synthesize: fake.synthesize });
    const request = buildRequest(voice, "Same text.");
    await Promise.all(Array.from({ length: 5 }, () => cache.get(request, "x")));
    expect(fake.calls).toHaveLength(1);
  });

  it("deduplicates across independent cache instances sharing the directory", async () => {
    const fake = fakeSynth();
    const request = buildRequest(voice, "Shared text.");
    const caches = Array.from({ length: 3 }, () => createTtsCache({ dir, synthesize: fake.synthesize }));
    const results = await Promise.all(caches.map((c) => c.get(request, "x")));
    expect(fake.calls).toHaveLength(1);
    expect(results.filter((r) => r.status === "miss")).toHaveLength(1);
    expect(existsSync(join(dir, `${requestHash(request)}.lock`))).toBe(false);
  });

  it("regenerates only forced blocks", async () => {
    const fake = fakeSynth();
    const a = buildRequest(voice, "Block A.");
    const b = buildRequest(voice, "Block B.");
    await Promise.all([a, b].map((r) => createTtsCache({ dir, synthesize: fake.synthesize }).get(r, r.body.text)));
    const forced = createTtsCache({ dir, synthesize: fake.synthesize, force: (label: string) => label === "a" });
    const [ra, rb] = await Promise.all([forced.get(a, "a"), forced.get(b, "b")]);
    expect([ra.status, rb.status]).toEqual(["forced", "hit"]);
    expect(fake.calls).toEqual(["Block A.", "Block B.", "Block A."]);
  });

  it("refuses to call the API in offline mode", async () => {
    const fake = fakeSynth();
    const cache = createTtsCache({ dir, synthesize: fake.synthesize, offline: true });
    await expect(cache.get(buildRequest(voice, "New text."), "n")).rejects.toThrow(/offline/);
    expect(fake.calls).toHaveLength(0);
  });

  it("treats a corrupted audio file as a miss", async () => {
    const fake = fakeSynth();
    const request = buildRequest(voice, "Fragile.");
    await createTtsCache({ dir, synthesize: fake.synthesize }).get(request, "f");
    await writeFile(join(dir, `${requestHash(request)}.mp3`), "truncated");
    expect(await readEntry(dir, requestHash(request))).toBeNull();
    const again = await createTtsCache({ dir, synthesize: fake.synthesize }).get(request, "f");
    expect(again.status).toBe("miss");
  });
});

describe("committed narration cache", () => {
  const cacheDir = join(__dirname, "..", "public", "audio", "narration");
  it("covers every block in src/narration.json, so builds and renders never need ElevenLabs", async () => {
    const scenes = narration.scenes;
    for (const [i, scene] of scenes.entries()) {
      const request = buildRequest(narration.voice, scene.text, { previous: scenes[i - 1]?.text, next: scenes[i + 1]?.text });
      const hash = requestHash(request);
      const entry = await readEntry(cacheDir, hash);
      expect(entry, `cache entry for ${scene.id} (run npm run narration)`).not.toBeNull();
      const built = captions.scenes.find((s) => s.id === scene.id) as { hash?: string; audio: string } | undefined;
      expect(built?.hash, `captions.json is stale for ${scene.id} (run npm run narration)`).toBe(hash);
      expect(built?.audio).toBe(`audio/narration/${hash}.mp3`);
      expect(JSON.parse(await readFile(join(cacheDir, `${hash}.json`), "utf8")).request.body.text).toBe(scene.text);
    }
  });
});
