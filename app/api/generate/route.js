
import OpenAI from "openai";


export async function POST(req) {
  try {
    const { topic, duration } = await req.json();

    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    // 1. Generate Script
    const scriptRes = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: `
Write a cinematic YouTube narration script about: ${topic}

Style:
- suspenseful
- documentary
- emotional

Duration: ${duration ? `${duration} minutes (do not make it shorter)` : "at least 8 minutes (do not make it shorter)"}

Rules:
- If a duration is specified, the script must be at least that long.
- If no duration is specified, the script must be at least 8 minutes.
- Do not produce a script shorter than the required duration.
          `,
        },
      ],
    });

    const script = scriptRes.choices[0].message.content;

    // 2. Break into scenes (JSON)
    const scenesRes = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: `
Break this script into scenes.

Return ONLY valid JSON:
[
  {
    "scene": 1,
    "narration": "...",
    "visual": "...",
    "mood": "...",
    "duration": 8
  }
]

Script:
${script}
          `,
        },
      ],
    });

    let scenes = scenesRes.choices[0].message.content;
    // Remove Markdown code block markers if present
    if (typeof scenes === 'string') {
      scenes = scenes.replace(/^```json[\r\n]*/i, '').replace(/```$/, '').trim();
    }
    try {
      scenes = JSON.parse(scenes);
    } catch {
      // fallback: keep as string if not valid JSON
    }

    // 3. Generate image prompts for each scene
    const promptsRes = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: `
Convert each scene below into one MidJourney image prompt.

Return ONLY valid JSON in this exact shape:
[
  {
    "scene": 1,
    "prompt": "..."
  }
]

Rules:
- No extra text, no markdown, no explanation.
- One prompt object per scene.
- Keep prompt visual and cinematic.
- Include these style tags directly in each prompt: cinematic, ultra realistic, dramatic lighting, 16:9.

Scenes:
${typeof scenes === "string" ? scenes : JSON.stringify(scenes)}
          `,
        },
      ],
    });

    let prompts = promptsRes.choices[0].message.content;
    if (typeof prompts === "string") {
      prompts = prompts.replace(/^```json[\r\n]*/i, "").replace(/```$/, "").trim();
    }
    try {
      prompts = JSON.parse(prompts);
    } catch {
      // Keep raw string if parsing fails; frontend has fallback parsing.
    }

    // 4. Generate audio prompts for each scene (text only, no Freesound yet)
    const audioPromptsRes = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: `
For each scene below, generate an audio prompt in the following format, making it easy to search for sound keywords on Pixabay. Use clear, concise sound effect keywords and describe the emotion for each scene. Format exactly as shown:

Scene 1 — [Scene Title]
\n🔊 Sound:\n\n[sound 1]\n[sound 2]\n[sound 3]\n\n🎯 Emotion: [emotion words]\n

Example:
Scene 1 — Burial
\n🔊 Sound:\n\nSoft wind\nDistant mourning voices (low, faded)\nLight drum (very slow, heartbeat-like)\n\n🎯 Emotion: Sad + uneasy\n
Scene 2 — Night Calm
\n🔊 Sound:\n\nCrickets (clear)\nLight wind\nSilence gaps (VERY IMPORTANT)\n\n🎯 Emotion: Calm before horror\n

Rules:
- Use only sound effect keywords that can be searched on Pixabay.
- List 2-5 sounds per scene, one per line.
- Make emotion a short phrase or a few words.
- Do not include any extra text, explanations, or JSON. Only output the formatted prompts for all scenes in order.

Scenes:
${typeof scenes === "string" ? scenes : JSON.stringify(scenes)}
          `,
        },
      ],
    });

    const audioPrompts = audioPromptsRes.choices[0].message.content;

    return Response.json({
      topic,
      script,
      scenes,
      prompts,
      audioPrompts,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}