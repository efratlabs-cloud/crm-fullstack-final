const mongoose = require("mongoose");
const connectDB = require("../config/db");
const Conversation = require("../models/Conversation");

// מנהל את היסטוריית השיחה המתמשכת של משתמש במסד הנתונים.
class MongoSession {
  // יוצר מופע שיחה המשויך למזהה המשתמש.
  constructor(userId) {
    this.userId = userId ? String(userId) : null;
  }

  // מחזיר מזהה Mongo תקין, או null אם המזהה אינו תקין.
  getObjectId() {
    if (!this.userId) return null;
    return mongoose.Types.ObjectId.isValid(this.userId)
      ? new mongoose.Types.ObjectId(this.userId)
      : null;
  }

  // מחזיר את מזהה המשתמש המשמש כמזהה השיחה.
  async getSessionId() {
    return this.userId;
  }

  // טוען את פריטי השיחה, עם הגבלת כמות אופציונלית.
  async getItems(limit) {
    await connectDB();
    const objectId = this.getObjectId();
    if (!objectId) return [];

    const conversation = await Conversation.findOne({
      userId: objectId,
    }).lean();
    const items = conversation?.items ?? [];
    return typeof limit === "number" ? items.slice(-limit) : items;
  }

  // מוסיף פריטים לשיחה ויוצר רשומת שיחה אם טרם קיימת.
  async addItems(items) {
    if (!Array.isArray(items) || items.length === 0) return;

    const objectId = this.getObjectId();
    if (!objectId) return;

    await connectDB();

    await Conversation.findOneAndUpdate(
      { userId: objectId },
      { $push: { items: { $each: items } } },
      { upsert: true, new: true },
    );
  }

  // מסיר ומחזיר את הפריט האחרון בשיחה.
  async popItem() {
    const objectId = this.getObjectId();
    if (!objectId) return undefined;

    await connectDB();
    const conversation = await Conversation.findOne({ userId: objectId });
    if (
      !conversation ||
      !Array.isArray(conversation.items) ||
      conversation.items.length === 0
    ) {
      return undefined;
    }

    const item = conversation.items[conversation.items.length - 1];
    conversation.items.pop();
    await conversation.save();
    return item;
  }

  // מוחק את רשומת השיחה של המשתמש.
  async clearSession() {
    const objectId = this.getObjectId();
    if (!objectId) return;

    await connectDB();
    await Conversation.deleteOne({ userId: objectId });
  }

  // מספק שם תאימות לקריאת פריטי השיחה כהודעות.
  async getMessages() {
    return this.getItems();
  }

  // מספק שם תאימות להוספת הודעות לשיחה.
  async addMessages(newMessages) {
    return this.addItems(newMessages);
  }
}

module.exports = { MongoSession };
