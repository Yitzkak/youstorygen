

const FREESOUND_API_KEY = process.env.FREESOUND_API_KEY;
const FREESOUND_BASE_URL = "https://freesound.org/apiv2";

/**
 * Search Freesound for a given sound keyword.
 * @param {string} query - The sound keyword to search for.
 * @param {number} [limit=3] - Number of results to return.
 * @returns {Promise<Array>} Array of sound objects with name, url, and preview.
 */
export async function searchFreesound(query, limit = 3) {
  const url = `${FREESOUND_BASE_URL}/search/text/?query=${encodeURIComponent(query)}&fields=id,name,previews,url&token=${FREESOUND_API_KEY}&page_size=${limit}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Freesound API error");
  const data = await res.json();
  return (data.results || []).map(sound => ({
    id: sound.id,
    name: sound.name,
    url: sound.url,
    preview: sound.previews ? sound.previews["preview-hq-mp3"] : null
  }));
}
