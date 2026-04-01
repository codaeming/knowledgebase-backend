const express = require("express");
const router = express.Router();
const { addContent, listDocuments, deleteDocument } = require("../services/contentService");

// POST /admin/add — ingest a new document
router.post("/add", async (req, res) => {
  try {
    const { title, content } = req.body;
    if (!title || !content) {
      return res.status(400).json({
        success: false,
        error: "Both 'title' and 'content' fields are required",
      });
    }
    console.log(`[Admin] POST /admin/add — title: "${title}"`);
    const result = await addContent(title, content);
    return res.status(201).json({
      success: true,
      message: `Document saved. ${result.chunksStored}/${result.totalChunks} chunks indexed.`,
      data: result,
    });
  } catch (err) {
    console.error("[Admin] /add error:", err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// GET /admin/documents — list all documents
router.get("/documents", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 50;
    const offset = parseInt(req.query.offset) || 0;
    const result = await listDocuments(limit, offset);
    return res.json({ success: true, data: result });
  } catch (err) {
    console.error("[Admin] /documents error:", err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

// DELETE /admin/documents/:id
router.delete("/documents/:id", async (req, res) => {
  try {
    const { id } = req.params;
    await deleteDocument(id);
    return res.json({ success: true, message: `Document ${id} deleted` });
  } catch (err) {
    console.error("[Admin] /delete error:", err.message);
    return res.status(500).json({ success: false, error: err.message });
  }
});

module.exports = router;
