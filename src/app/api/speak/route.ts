import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

/**
 * Text to speech for the analyst line, via ElevenLabs.
 *
 * The key never leaves the server. If it is not set the route returns 204 and
 * the client simply stays quiet — voice is an enhancement, never a dependency.
 *
 * Every client in a room asks for the same line, so the audio is cached here by
 * text. Six people watching a draft costs one synthesis per pick, not six.
 */

const ENDPOINT = "https://api.elevenlabs.io/v1/text-to-speech";

// A deep, unhurried read suits a draft desk. Override per taste — GET this
// route to see the voices on your own account.
const DEFAULT_VOICE = "pNInz6obpgDQGcFmaJgB";
const DEFAULT_MODEL = "eleven_turbo_v2_5";

const MAX_CHARS = 400;
const CACHE_LIMIT = 64;
const cache = new Map<string, ArrayBuffer>();

function remember(key: string, audio: ArrayBuffer) {
  cache.set(key, audio);
  while (cache.size > CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function audioResponse(audio: ArrayBuffer, cached: boolean) {
  return new Response(audio, {
    headers: {
      "content-type": "audio/mpeg",
      "cache-control": "no-store",
      "x-ww-cache": cached ? "hit" : "miss",
    },
  });
}

export async function POST(req: Request) {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) return new Response(null, { status: 204 });

  let body: { text?: string };
  try {
    body = (await req.json()) as { text?: string };
  } catch {
    return NextResponse.json({ error: "Bad request body." }, { status: 400 });
  }

  const text = (body.text ?? "").trim().slice(0, MAX_CHARS);
  if (!text) return NextResponse.json({ error: "Nothing to say." }, { status: 400 });

  const voice = process.env.ELEVENLABS_VOICE_ID ?? DEFAULT_VOICE;
  const model = process.env.ELEVENLABS_MODEL_ID ?? DEFAULT_MODEL;
  const cacheKey = `${voice}:${model}:${text}`;

  const hit = cache.get(cacheKey);
  if (hit) return audioResponse(hit, true);

  try {
    const res = await fetch(`${ENDPOINT}/${voice}`, {
      method: "POST",
      headers: {
        "xi-api-key": key,
        "content-type": "application/json",
        accept: "audio/mpeg",
      },
      body: JSON.stringify({
        text,
        model_id: model,
        voice_settings: {
          // A touch of instability keeps it from sounding read-aloud, and the
          // style push gives it the lift an announcer has.
          stability: 0.4,
          similarity_boost: 0.75,
          style: 0.45,
          use_speaker_boost: true,
        },
      }),
    });

    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      console.error("speak: ElevenLabs returned", res.status, detail.slice(0, 300));
      // The draft carries on silently rather than surfacing an error.
      return new Response(null, { status: 204 });
    }

    const audio = await res.arrayBuffer();
    remember(cacheKey, audio);
    return audioResponse(audio, false);
  } catch (e) {
    console.error("speak: could not reach ElevenLabs —", e);
    return new Response(null, { status: 204 });
  }
}

/** Lists the voices on your account, so you can pick one for ELEVENLABS_VOICE_ID. */
export async function GET() {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "ELEVENLABS_API_KEY is not set." },
      { status: 503 }
    );
  }

  try {
    const res = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": key },
    });
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      return NextResponse.json(
        { error: `ElevenLabs returned ${res.status}.`, detail: detail.slice(0, 500) },
        { status: 502 }
      );
    }
    const data = (await res.json()) as {
      voices?: Array<{ voice_id: string; name: string; labels?: Record<string, string> }>;
    };

    return NextResponse.json({
      inUse: process.env.ELEVENLABS_VOICE_ID ?? DEFAULT_VOICE,
      voices: (data.voices ?? []).map((v) => ({
        voice_id: v.voice_id,
        name: v.name,
        labels: v.labels ?? {},
      })),
    });
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Could not reach ElevenLabs." },
      { status: 502 }
    );
  }
}
