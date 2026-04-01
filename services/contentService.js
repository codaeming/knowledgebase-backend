const supabase = require("../supabaseClient");
const { cleanText, chunkText } = require("./processingService");
const { generateEmbedding } = require("./embeddingService");

async function addContent(title, content) {
  const errors = [];

  if (!title?.trim()) throw new Error("Title is required");
  if (!content?.trim()) throw new Error("Content is required");

  console.log(`[Content] addContent: "${title}" (${content.length} chars)`);

  // Save document
  const { data: doc, error: docErr } = await supabase
    .from("documents")
    .insert({ title: title.trim(), content: content.trim() })
    .select("id")
    .single();

  if (docErr) {
    console.error("[Content] Failed to insert document:", docErr.message);
    throw new Error(`DB error saving document: ${docErr.message}`);
  }

  const documentId = doc.id;
  console.log(`[Content] Document saved with id: ${documentId}`);

  // Clean + chunk
  const cleaned = cleanText(content);
  const chunks = chunkText(cleaned);
  console.log(`[Content] ${chunks.length} chunks ready for embedding`);

  let chunksStored = 0;

  for (let i = 0; i < chunks.length; i++) {
    const chunkText_ = chunks[i];
    try {
      const embedding = await generateEmbedding(chunkText_);
      const { error: chunkErr } = await supabase.from("chunks").insert({
        document_id: documentId,
        chunk_text: chunkText_,
        embedding,
        metadata: { chunk_index: i, total_chunks: chunks.length },
      });

      if (chunkErr) {
        const msg = `Chunk ${i} DB insert failed: ${chunkErr.message}`;
        console.error("[Content]", msg);
        errors.push(msg);
      } else {
        chunksStored++;
        console.log(`[Content] Chunk ${i + 1}/${chunks.length} stored`);
      }
    } catch (embErr) {
      const msg = `Chunk ${i} embedding failed: ${embErr.message}`;
      console.error("[Content]", msg);
      errors.push(msg);
    }

    // Small delay to respect HF free-tier rate limits
    if (i < chunks.length - 1) await sleep(300);
  }

  console.log(`[Content] Done. ${chunksStored}/${chunks.length} chunks stored`);
  return { documentId, chunksStored, totalChunks: chunks.length, errors };
}

async function listDocuments(limit = 50, offset = 0) {
  try {
    const { data, error, count } = await supabase
      .from("documents")
      .select("id, title, created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error) throw new Error(error.message);
    return { documents: data, total: count };
  } catch (err) {
    console.error("[Content] listDocuments error:", err.message);
    throw err;
  }
}

async function deleteDocument(id) {
  try {
    const { error } = await supabase.from("documents").delete().eq("id", id);
    if (error) throw new Error(error.message);
    console.log(`[Content] Deleted document ${id}`);
    return true;
  } catch (err) {
    console.error("[Content] deleteDocument error:", err.message);
    throw err;
  }
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

module.exports = { addContent, listDocuments, deleteDocument };
