const axios = require("axios");

const HF_API_URL = "https://router.huggingface.co/hf-inference/models/sentence-transformers/all-MiniLM-L6-v2/pipeline/feature-extraction";

const HF_TOKEN = process.env.HUGGINGFACE_TOKEN;

async function generateEmbedding(text) {
  try {
    if (!text || typeof text !== "string") {
      throw new Error("text required");
    }
    console.log(`[Embedding] Requesting embedding for ${text.length} chars`);
    const headers = { "Content-Type": "application/json" };
    if (HF_TOKEN) {
      headers["Authorization"] = `Bearer ${HF_TOKEN}`;
    }
    const response = await axios.post(
      HF_API_URL,
      { inputs: text },
      { headers, timeout: 30000 }
    );
    let embedding = response.data;
    if (Array.isArray(embedding[0])) {
      embedding = embedding[0];
    }
    if (!Array.isArray(embedding) || embedding.length === 0) {
      throw new Error("Empty embedding received");
    }
    console.log(`[Embedding] Success — ${embedding.length}-dim vector`);
    return embedding;
  } catch (err) {
    console.error("[Embedding] Failed:", err.response?.data || err.message);
    throw err;
  }
}

module.exports = { generateEmbedding };