const express = require("express");
const router = express.Router();
const {
  registerUser,
  loginUser,
  googleLogin,
  getMe,
} = require("../controllers/authController");

const { protect } = require("../middlewares/authMiddleware");

// @route POST /api/auth/login
// מנתב בקשת התחברות באמצעות פרטי המשתמש.
router.post("/login", loginUser);

// @route POST /api/auth/google-login
// מנתב התחברות באמצעות חשבון Google.
router.post("/google", googleLogin);

// @route GET /api/auth/me
// מחזיר את פרטי המשתמש המחובר לאחר אימות ההרשאה.
router.get("/me", protect, getMe);

// @route POST /api/auth/register
// מנתב בקשה ליצירת משתמש חדש.
router.post("/register", registerUser);

module.exports = router;
