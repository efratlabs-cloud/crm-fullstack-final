const express = require("express");
const {
  getActivities,
  getActivityById,
  createActivity,
  updateActivity,
  deleteActivity,
} = require("../controllers/activityController");
const { protect } = require("../middlewares/authMiddleware");

const router = express.Router();

// מחייב אימות משתמש בכל נתיבי הפעילויות.
router.use(protect);

// מציג את רשימת הפעילויות.
router.get("/", getActivities);
// מציג פעילות לפי מזהה.
router.get("/:id", getActivityById);
// יוצר פעילות חדשה.
router.post("/", createActivity);
// מעדכן פעילות קיימת.
router.put("/:id", updateActivity);
// מוחק פעילות לפי מזהה.
router.delete("/:id", deleteActivity);

module.exports = router;
