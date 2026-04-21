import { searchFreesound } from "../freesound";

export async function POST(req) {
  try {
    const { soundKeywords } = await req.json();
    if (!Array.isArray(soundKeywords)) {
      return Response.json({ error: "soundKeywords must be an array" }, { status: 400 });
    }
    const results = [];
    for (const keyword of soundKeywords) {
      try {
        const found = await searchFreesound(keyword, 2);
        results.push({ keyword, results: found });
      } catch (e) {
        results.push({ keyword, results: [], error: e.message });
      }
    }
    return Response.json({ results });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}
