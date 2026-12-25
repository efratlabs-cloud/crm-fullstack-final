const express = require("express");
const router = express.Router();
const {
  askAssistant,
  generateFollowup,
  updateLeadAiDraft,
  getChatHistory,
  clearChat,
} = require("../controllers/aiController");

const { protect } = require("../middlewares/authMiddleware");

// מציג את היסטוריית השיחה של המשתמש המחובר.
router.get("/history", protect, getChatHistory);
// שולח שאלה לעוזר הבינה המלאכותית.
router.post("/ask", protect, askAssistant);
// נתיב חלופי לשליחת הודעה לעוזר.
router.post("/chat", protect, askAssistant);
// יוצר הודעת מעקב עבור ליד.
router.post("/followup", protect, generateFollowup);
// מעדכן טיוטת הודעת המעקב של ליד.
router.put("/followup", protect, updateLeadAiDraft);
// מוחק את היסטוריית השיחה של המשתמש.
router.post("/clear", protect, clearChat);

module.exports = router;