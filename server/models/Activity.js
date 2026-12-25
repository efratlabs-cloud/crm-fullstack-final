const mongoose = require("mongoose");

// מגדיר פעילות מסוג פגישה או משימה ואת פרטיה.
const activitySchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["meeting", "task"],
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    date: {
      type: String,
      required: true,
      validate: {
        // מאמת את תבנית התאריך וגם את תקפותו בלוח השנה.
        validator: (value) => {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
          const parsed = new Date(`${value}T00:00:00.000Z`);
          return (
            !Number.isNaN(parsed.getTime()) &&
            parsed.toISOString().slice(0, 10) === value
          );
        },
        message: "התאריך חייב להיות בפורמט YYYY-MM-DD תקין",
      },
    },
    time: {
      type: String,
      required: true,
      // מגביל את השעה לפורמט 24 שעות HH:mm.
      match: [/^([01]\d|2[0-3]):[0-5]\d$/, "השעה חייבת להיות בפורמט HH:mm"],
    },
    lead: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Lead",
    },
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Customer",
    },
    meetingNumber: {
      type: Number,
      min: 1,
    },
    notes: {
      type: String,
      default: "",
    },
    status: {
      type: String,
      enum: ["open", "completed", "cancelled"],
      default: "open",
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Activity", activitySchema);
