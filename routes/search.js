const express = require("express");
const router = express.Router();
const { searchSimilar, askAI } = require("../services/searchService");

// POST /search
router.post("/search", async (req, res) => {
  try {
    const { query, limit = 5 } = req.body;
    if (!query?.trim()) {
      return res.status(400).json({ success: false, error: "Query is required" });
    }
    console.log(`[Search] POST /search — query: "${query}"`);
    const results = await searchSimilar(query.trim(), Math.min(limit, 10));
    if (!results || results.length === 0) {
      return res.json({
        success: true,
        data: [],
        message: "No results found. Try different keywords.",
      });
    }
    return res.json({ success: true, data: results });
  } catch (err) {
    console.error("[Search] /search error:", err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// POST /ask
router.post("/ask", async (req, res) => {
  try {
    const { query } = req.body;
    if (!query?.trim()) {
      return res.status(400).json({ success: false, error: "Query is required" });
    }
    console.log(`[Ask] POST /ask — query: "${query}"`);
    const chunks = await searchSimilar(query.trim(), 5);
    if (!chunks || chunks.length === 0) {
      return res.json({
        success: true,
        answer: null,
        sources: [],
        usedAI: false,
        message: "No relevant content found in the knowledge base.",
      });
    }
    const { answer, usedAI, error: aiError } = await askAI(query.trim(), chunks);
    return res.json({
      success: true,
      answer,
      sources: chunks,
      usedAI,
      ...(aiError && { aiWarning: "AI answer unavailable, showing search results only." }),
    });
  } catch (err) {
    console.error("[Ask] /ask error:", err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
