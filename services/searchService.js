const supabase = require("../supabaseClient");
const { generateEmbedding } = require("./embeddingService");
const axios = require("axios");

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const GROQ_KEY = process.env.GROQ_API_KEY;
const GROQ_MODEL = "llama3-8b-8192";

async function searchSimilar(query, topK = 5) {
  try {
    if (!query?.trim()) throw new Error("Query is required");
    console.log(`[Search] searchSimilar: "${query}" (top ${topK})`);

    const queryEmbedding = await generateEmbedding(query.trim());
    console.log(`[Search] Embedding length: ${queryEmbedding.length}`);

    // Direct query instead of RPC
    const { data: chunks, error: chunksError } = await supabase
      .from("chunks")
      .select("id, document_id, chunk_text, metadata");

    if (chunksError) {
      console.error("[Search] Chunks fetch error:", chunksError.message);
      throw new Error(chunksError.message);
    }

    console.log(`[Search] Total chunks fetched: ${chunks?.length}`);

    if (!chunks || chunks.length === 0) return [];

    // Get document titles
    const { data: docs, error: docsError } = await supabase
      .from("documents")
      .select("id, title");

    if (docsError) {
      console.error("[Search] Docs fetch error:", docsError.message);
      throw new Error(docsError.message);
    }

    const docMap = {};
    docs.forEach((d) => { docMap[d.id] = d.title; });

    // Fetch embeddings separately
    const { data: embedData, error: embedError } = await supabase
      .from("chunks")
      .select("id, embedding");

    if (embedError) {
      console.error("[Search] Embed fetch error:", embedError.message);
      throw new Error(embedError.message);
    }

    const embedMap = {};
    embedData.forEach((e) => { embedMap[e.id] = e.embedding; });

    // Calculate cosine similarity manually
    function cosineSimilarity(a, b) {
      if (!a || !b) return 0;
      // Parse if string
      const vecA = typeof a === "string" ? JSON.parse(a.replace(/^\[/, "[").replace(/\]$/, "]")) : a;
      const vecB = typeof b === "string" ? JSON.parse(b.replace(/^\[/, "[").replace(/\]$/, "]")) : b;
      
      let dot = 0, normA = 0, normB = 0;
      for (let i = 0; i < vecA.length; i++) {
        dot += vecA[i] * vecB[i];
        normA += vecA[i] * vecA[i];
        normB += vecB[i] * vecB[i];
      }
      return dot / (Math.sqrt(normA) * Math.sqrt(normB));
    }

    // Score and sort
    const results = chunks
      .map((chunk) => {
        const embedding = embedMap[chunk.id];
        const similarity = cosineSimilarity(queryEmbedding, embedding);
        return {
          id: chunk.id,
          document_id: chunk.document_id,
          chunk_text: chunk.chunk_text,
          metadata: chunk.metadata,
          similarity,
          doc_title: docMap[chunk.document_id] || "Untitled",
        };
      })
      .filter((r) => r.similarity > 0.4)
      .sort((a, b) => b.similarity - a.similarity)
      .slice(0, topK);

    console.log(`[Search] Found ${results.length} results`);
    return results;
  } catch (err) {
    console.error("[Search] searchSimilar error:", err.message);
    throw err;
  }
}

async function askAI(query, contextChunks) {
  if (!GROQ_KEY) {
    console.warn("[AI] GROQ_API_KEY not set — skipping AI answer");
    return { answer: null, usedAI: false };
  }
  if (!contextChunks || contextChunks.length === 0) {
    return { answer: "No relevant information found.", usedAI: false };
  }
  try {
    const contextText = contextChunks
      .map((c, i) => `[${i + 1}] ${c.chunk_text}`)
      .join("\n\n");
    const response = await axios.post(
      GROQ_API_URL,
      {
        model: GROQ_MODEL,
        messages: [
          { role: "system", content: "Answer using ONLY the provided context. Be concise." },
          { role: "user", content: `Context:\n${contextText}\n\nQuestion: ${query}` },
        ],
        max_tokens: 512,
        temperature: 0.3,
      },
      {
        headers: { Authorization: `Bearer ${GROQ_KEY}`, "Content-Type": "application/json" },
        timeout: 20000,
      }
    );
    const answer = response.data.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error("Empty response");
    return { answer, usedAI: true };
  } catch (err) {
    console.error("[AI] Groq failed:", err.message);
    return { answer: null, usedAI: false, error: err.message };
  }
}

module.exports = { searchSimilar, askAI };