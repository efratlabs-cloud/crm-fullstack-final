const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

// מגדיר את מבנה המשתמש, פרטי ההתחברות והתפקיד במערכת.
const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 60,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    passwordHash: {
      type: String,
      // דורש סיסמה רק למשתמש שאינו מתחבר באמצעות Google.
      required: function () {
        return !this.googleId;
      },
      minlength: [6, "הסיסמה חייבת להכיל לפחות 6 תווים"],
    },
    googleId: {
      type: String,
      index: true,
    },
    role: {
      type: String,
      enum: ["admin", "user"],
      default: "user",
    },
  },
  { timestamps: true },
);

// פונקציית עזר להשוואת סיסמה בהתחברות מול passwordHash
// משווה סיסמה שהוזנה לגיבוב השמור של המשתמש.
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.passwordHash);
};

module.exports = mongoose.model("User", userSchema);
