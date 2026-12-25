const express = require('express');
const router = express.Router();
const {
  getProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
} = require('../controllers/projectController');
const { protect } = require('../middlewares/authMiddleware');

// אבטחה גורפת לכל נתיבי הפרויקטים
router.use(protect);

// @route POST /api/projects
// יוצר פרויקט חדש.
router.post("/", createProject);

// @route GET /api/projects
// מציג את רשימת הפרויקטים.
router.get("/", getProjects);

// @route GET /api/projects/:id
// מציג פרויקט לפי מזהה.
router.get("/:id", getProjectById);

// @route PUT /api/projects/:id
// מעדכן פרויקט קיים.
router.put("/:id", updateProject);

// @route DELETE /api/projects/:id
// מוחק פרויקט לפי מזהה.
router.delete("/:id", deleteProject);

module.exports = router;