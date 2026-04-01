const CHUNK_SIZE = 400;
const CHUNK_OVERLAP = 80;

function cleanText(text) {
  try {
    if (!text || typeof text !== "string") {
      throw new Error("cleanText: input must be a non-empty string");
    }
    const cleaned = text
      .replace(/[\r\n]+/g, " ")
      .replace(/\s{2,}/g, " ")
      .replace(/[^\x20-\x7E\u00A0-\uFFFF]/g, "")
      .trim();
    console.log(`[Processing] cleanText: ${text.length} → ${cleaned.length} chars`);
    return cleaned;
  } catch (err) {
    console.error("[Processing] cleanText error:", err.message);
    throw err;
  }
}

function chunkText(text, size = CHUNK_SIZE, overlap = CHUNK_OVERLAP) {
  try {
    if (!text) throw new Error("chunkText: text is required");
    const chunks = [];
    let start = 0;
    while (start < text.length) {
      const end = Math.min(start + size, text.length);
      const chunk = text.slice(start, end).trim();
      if (chunk.length > 10) {
        chunks.push(chunk);
      }
      start += size - overlap;
    }
    console.log(`[Processing] chunkText: ${chunks.length} chunks from ${text.length} chars`);
    return chunks;
  } catch (err) {
    console.error("[Processing] chunkText error:", err.message);
    throw err;
  }
}

module.exports = { cleanText, chunkText };
