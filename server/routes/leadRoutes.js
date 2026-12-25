const express = require("express");
const router = express.Router();
const {
  getLeads,
  getLeadById,
  createLead,
  updateLead,
  deleteLead,
} = require("../controllers/leadController");

const { protect } = require("../middlewares/authMiddleware");

//כיון שכולם צריכים להיות מחוברים כדי לגשת ללידים, נשתמש במידלוור של ההגנה על כל הנתיבים
router.use(protect);

// @route POST /api/leads
// יוצר ליד חדש.
router.post("/", createLead);

// @route GET /api/leads
// מציג את רשימת הלידים.
router.get("/", getLeads);

// @route GET /api/leads/:id
// מציג ליד לפי מזהה.
router.get("/:id", getLeadById);

// @route PUT /api/leads/:id
// מעדכן ליד קיים.
router.put("/:id", updateLead);

// @route DELETE /api/leads/:id
// מוחק ליד לפי מזהה.
router.delete("/:id", deleteLead);

module.exports = router;
