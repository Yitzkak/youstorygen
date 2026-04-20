import OpenAI from "openai";

const PROVIDERS = {
  openai: {
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: process.env.OPENAI_BASE_URL || undefined,
    model: process.env.OPENAI_IMAGE_MODEL || "gpt-image-1",
    size: process.env.OPENAI_IMAGE_SIZE || "1024x1024",
  },
  "nano-banana": {
    apiKey: process.env.NANO_BANANA_API_KEY || process.env.OPENROUTER_API_KEY,
    baseURL: process.env.NANO_BANANA_BASE_URL || process.env.OPENROUTER_BASE_URL,
    model: process.env.NANO_BANANA_MODEL || "google/gemini-2.5-flash-image-preview",
    size: process.env.NANO_BANANA_IMAGE_SIZE || "1024x1024",
  },
  qwen: {
    apiKey: process.env.QWEN_IMAGE_API_KEY || process.env.OPENROUTER_API_KEY,
    baseURL: process.env.QWEN_IMAGE_BASE_URL || process.env.OPENROUTER_BASE_URL,
    model: process.env.QWEN_IMAGE_MODEL || "qwen/qwen-image",
    size: process.env.QWEN_IMAGE_SIZE || "1024x1024",
  },
};

export async function POST(req) {
  try {
    const { prompt, provider = "openai" } = await req.json();
    const providerConfig = PROVIDERS[provider];

    if (!providerConfig) {
      return Response.json({ error: `Unsupported provider: ${provider}` }, { status: 400 });
    }
    if (!providerConfig.apiKey) {
      return Response.json(
        { error: `Missing API key for provider: ${provider}` },
        { status: 400 }
      );
    }

    const client = new OpenAI({
      apiKey: providerConfig.apiKey,
      baseURL: providerConfig.baseURL,
    });

    const imageRes = await client.images.generate({
      prompt,
      model: providerConfig.model,
      n: 1,
      size: providerConfig.size,
    });

    const image = imageRes?.data?.[0];
    const url = image?.url || (image?.b64_json ? `data:image/png;base64,${image.b64_json}` : null);

    if (!url) {
      return Response.json(
        { error: "Image generation response did not contain a renderable image URL." },
        { status: 502 }
      );
    }

    return Response.json({ url, provider, model: providerConfig.model });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
