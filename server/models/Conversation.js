const mongoose = require("mongoose");

// מגדיר היסטוריית פריטי שיחה המשויכת למשתמש.
const ConversationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    items: {
      type: Array,
      default: [],
    },
  },
  { timestamps: true },
);

// מאנדקס את מזהה המשתמש לחיפוש יעיל של השיחה.
ConversationSchema.index({ userId: 1 });

module.exports = mongoose.model("Conversation", ConversationSchema);
