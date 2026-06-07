/**
 * Claude LLM client via Butterbase chat completions.
 * Falls back to deterministic mock when Butterbase is not configured.
 */

const BUTTERBASE_URL = process.env.NEXT_PUBLIC_BUTTERBASE_URL?.replace(/\/$/, "");
const APP_ID = process.env.NEXT_PUBLIC_BUTTERBASE_ANON_KEY;
const SERVICE_KEY = process.env.BUTTERBASE_SERVICE_KEY;

interface ChatCompletionResponse {
  choices?: Array<{ message?: { content?: string } }>;
}

export async function callClaude(prompt: string): Promise<string> {
  if (BUTTERBASE_URL && APP_ID && SERVICE_KEY) {
    try {
      const res = await fetch(`${BUTTERBASE_URL}/v1/${APP_ID}/chat/completions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${SERVICE_KEY}`,
        },
        body: JSON.stringify({
          model: "anthropic/claude-haiku-4.5",
          max_tokens: 1024,
          messages: [{ role: "user", content: prompt }],
        }),
      });

      if (res.ok) {
        const data = (await res.json()) as ChatCompletionResponse;
        return data.choices?.[0]?.message?.content ?? "";
      }
    } catch {
      // Fall through to mock
    }
  }

  return generateMockLLMResponse(prompt);
}

function generateMockLLMResponse(prompt: string): string {
  const lower = prompt.toLowerCase();

  if (lower.includes("pinned a moment") || lower.includes("moment profile")) {
    const emotions = ["longing", "joy", "nostalgia", "excitement", "serenity", "melancholy"];
    const emotion = emotions[Math.floor(Math.random() * emotions.length)];
    return JSON.stringify({
      primary_emotion: emotion,
      intensity: Math.floor(Math.random() * 4) + 5,
      mood_description: `A wave of ${emotion} washes over the listener as the music peaks.`,
      keywords: ["drifting", "quiet", "reflective"],
      memory_summary: `User felt a deep sense of ${emotion} at this musical moment.`,
      lastfm_seed_tags: [emotion, "indie", "ambient"],
    });
  }

  if (lower.includes("select 5-6 songs") || lower.includes("playlist_name")) {
    return JSON.stringify({
      playlist_name: "Emotional Echo Chamber",
      narrative:
        "This playlist mirrors the emotional arc discovered in your pinned moments — moving from introspective calm through waves of longing and arriving at hopeful resolution.",
      selected_song_ids: [],
      why_each_song: [],
      memory_citations: ["Your pinned moments show a recurring theme of emotional contrast"],
    });
  }

  if (lower.includes("last.fm similar tracks") || lower.includes("similarity_reason")) {
    return JSON.stringify({
      playlist_name: "Discovered For You",
      narrative:
        "Tracks surfaced from your emotional fingerprint — each one echoes a feeling you've already marked as meaningful.",
      recommendations: [],
      memory_citations: ["Based on your pinned listening moments"],
    });
  }

  return "{}";
}
