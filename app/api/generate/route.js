import OpenAI from "openai";

export async function POST(req) {
  try {
    const { topic } = await req.json();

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

Length: 1200-1500 words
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

    // 4. Generate audio prompts for each scene
    const audioPromptsRes = await client.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "user",
          content: `
For each scene below, write a detailed prompt for an AI voice generator to create a realistic, expressive narration audio clip. Focus on mood, pacing, emotion, and any special vocal effects. Return ONLY valid JSON:
[
  {
    "scene": 1,
    "audioPrompt": "..."
  }
]

Scenes:
${scenes}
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