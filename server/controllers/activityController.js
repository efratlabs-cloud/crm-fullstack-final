const mongoose = require("mongoose");
const Activity = require("../models/Activity");
const Lead = require("../models/Lead");

const isValidDate = (date) => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }
  const parsed = new Date(`${date}T00:00:00.000Z`);
  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === date
  );
};

const isValidTime = (time) =>
  typeof time === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(time);

const populateRelations = (query) => {
  let populatedQuery = query.populate(
    "lead",
    "name phone email serviceType status",
  );
  if (mongoose.models.Customer) {
    populatedQuery = populatedQuery.populate({
      path: "customer",
      select: "name phone email",
      strictPopulate: false,
    });
  }
  return populatedQuery;
};

const populateCustomerFallback = async (activities) => {
  if (mongoose.models.Customer || activities.length === 0) {
    return activities.map((activity) =>
      typeof activity.toObject === "function" ? activity.toObject() : activity,
    );
  }

  const customerIds = activities
    .map((activity) => activity.customer)
    .filter(Boolean)
    .map((customer) =>
      typeof customer === "object" && customer._id
        ? customer._id
        : customer,
    );
  const fallbackCustomers = await Lead.find({
    _id: { $in: customerIds },
  })
    .select("name phone email")
    .lean();
  const customersById = new Map(
    fallbackCustomers.map((customer) => [String(customer._id), customer]),
  );

  return activities.map((activity) => {
    const result =
      typeof activity.toObject === "function" ? activity.toObject() : activity;
    const customerId =
      result.customer && typeof result.customer === "object"
        ? result.customer._id
        : result.customer;
    return {
      ...result,
      customer: customerId
        ? customersById.get(String(customerId)) || null
        : null,
    };
  });
};

const validateReference = async (id, model, fallbackModel, label) => {
  if (id === undefined || id === null || id === "") return null;
  if (!mongoose.isValidObjectId(id)) {
    return { message: `המזהה של ${label} אינו תקין` };
  }
  const targetModel = model || fallbackModel;
  const exists = await targetModel.exists({ _id: id });
  return exists ? null : { message: `${label} לא נמצא` };
};

const sendError = (res, error, message) => {
  console.error(message, error);
  const status =
    error.name === "ValidationError" || error.name === "CastError" ? 400 : 500;
  return res.status(status).json({ message, error: error.message });
};

const getActivities = async (req, res) => {
  try {
    const { customerId, month, year, type } = req.query;
    const filter = {};

    if (customerId) {
      if (!mongoose.isValidObjectId(customerId)) {
        return res.status(400).json({ message: "מזהה לקוח לא תקין" });
      }
      filter.customer = customerId;
    }

    if (type) {
      if (!["meeting", "task"].includes(type)) {
        return res.status(400).json({ message: "סוג פעילות לא תקין" });
      }
      filter.type = type;
    }

    if (year !== undefined) {
      const yearNumber = Number(year);
      if (!Number.isInteger(yearNumber) || yearNumber < 1900 || yearNumber > 9999) {
        return res.status(400).json({ message: "שנה לא תקינה" });
      }
      if (month !== undefined) {
        const monthNumber = Number(month);
        if (!Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) {
          return res.status(400).json({ message: "חודש לא תקין" });
        }
        const nextMonth = new Date(Date.UTC(yearNumber, monthNumber, 1))
          .toISOString()
          .slice(0, 10);
        filter.date = {
          $gte: `${yearNumber}-${String(monthNumber).padStart(2, "0")}-01`,
          $lt: nextMonth,
        };
      } else {
        filter.date = new RegExp(`^${yearNumber}-`);
      }
    } else if (month !== undefined) {
      const monthNumber = Number(month);
      if (!Number.isInteger(monthNumber) || monthNumber < 1 || monthNumber > 12) {
        return res.status(400).json({ message: "חודש לא תקין" });
      }
      filter.date = new RegExp(`-${String(monthNumber).padStart(2, "0")}-`);
    }

    const activities = await populateRelations(
      Activity.find(filter).sort({ date: 1, time: 1 }),
    );
    res.status(200).json(await populateCustomerFallback(activities));
  } catch (error) {
    return sendError(res, error, "שגיאה בשליפת הפעילויות");
  }
};

const getActivityById = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "מזהה פעילות לא תקין" });
    }

    const activity = await populateRelations(
      Activity.findById(req.params.id),
    );
    if (!activity) {
      return res.status(404).json({ message: "הפעילות לא נמצאה" });
    }

    const [result] = await populateCustomerFallback([activity]);
    res.status(200).json(result);
  } catch (error) {
    return sendError(res, error, "שגיאה בשליפת הפעילות");
  }
};

const createActivity = async (req, res) => {
  try {
    const {
      type,
      title,
      date,
      time,
      lead,
      customer,
      meetingNumber,
      notes,
      status,
    } = req.body || {};

    if (!["meeting", "task"].includes(type)) {
      return res.status(400).json({ message: "סוג הפעילות אינו תקין" });
    }
    if (typeof title !== "string" || !title.trim()) {
      return res.status(400).json({ message: "נא להזין נושא לפעילות" });
    }
    if (!isValidDate(date)) {
      return res.status(400).json({ message: "נא להזין תאריך תקין" });
    }
    if (!isValidTime(time)) {
      return res.status(400).json({ message: "נא להזין שעה בפורמט HH:mm" });
    }

    const leadError = await validateReference(lead, Lead, Lead, "הליד");
    if (leadError) return res.status(400).json(leadError);
    const Customer = mongoose.models.Customer;
    const customerError = await validateReference(
      customer,
      Customer,
      Lead,
      "הלקוח",
    );
    if (customerError) return res.status(400).json(customerError);

    let selectedMeetingNumber;
    if (type === "meeting") {
      selectedMeetingNumber = Number(meetingNumber);
      if (
        !Number.isInteger(selectedMeetingNumber) ||
        selectedMeetingNumber < 1 ||
        selectedMeetingNumber > 5
      ) {
        return res
          .status(400)
          .json({ message: "יש לבחור מספר פגישה בין 1 ל־5" });
      }
    }

    if (status && !["open", "completed", "cancelled"].includes(status)) {
      return res.status(400).json({ message: "סטטוס פעילות לא תקין" });
    }

    const activity = await Activity.create({
      type,
      title: title.trim(),
      date,
      time,
      lead: lead || undefined,
      customer: customer || undefined,
      meetingNumber: selectedMeetingNumber,
      notes: typeof notes === "string" ? notes : "",
      status: status || "open",
    });

    const [result] = await populateCustomerFallback([
      await populateRelations(Activity.findById(activity._id)),
    ]);
    res.status(201).json(result);
  } catch (error) {
    return sendError(res, error, "שגיאה ביצירת הפעילות");
  }
};

const updateActivity = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "מזהה פעילות לא תקין" });
    }

    const activity = await Activity.findById(req.params.id);
    if (!activity) {
      return res.status(404).json({ message: "הפעילות לא נמצאה" });
    }

    const updates = req.body || {};
    const hasTypeUpdate = Object.prototype.hasOwnProperty.call(updates, "type");
    const hasMeetingNumberUpdate = Object.prototype.hasOwnProperty.call(
      updates,
      "meetingNumber",
    );
    const nextType = hasTypeUpdate ? updates.type : activity.type;

    if (hasTypeUpdate && !["meeting", "task"].includes(nextType)) {
      return res.status(400).json({ message: "סוג הפעילות אינו תקין" });
    }
    if (hasMeetingNumberUpdate && nextType !== "meeting") {
      return res
        .status(400)
        .json({ message: "ניתן לבחור מספר רק עבור פגישה" });
    }
    if (nextType === "meeting") {
      if (hasMeetingNumberUpdate) {
        const selectedMeetingNumber = Number(updates.meetingNumber);
        if (
          !Number.isInteger(selectedMeetingNumber) ||
          selectedMeetingNumber < 1 ||
          selectedMeetingNumber > 5
        ) {
          return res
            .status(400)
            .json({ message: "יש לבחור מספר פגישה בין 1 ל־5" });
        }
        activity.meetingNumber = selectedMeetingNumber;
      } else if (
        activity.type !== "meeting" ||
        !activity.meetingNumber
      ) {
        return res
          .status(400)
          .json({ message: "יש לבחור מספר פגישה בין 1 ל־5" });
      }
    } else {
      activity.meetingNumber = undefined;
    }

    if (hasTypeUpdate) {
      activity.type = nextType;
    }

    const allowedFields = ["title", "date", "time", "lead", "customer", "notes", "status"];
    for (const field of allowedFields) {
      if (!Object.prototype.hasOwnProperty.call(updates, field)) continue;
      if (field === "lead") {
        const referenceError = await validateReference(
          updates.lead,
          Lead,
          Lead,
          "הליד",
        );
        if (referenceError) return res.status(400).json(referenceError);
        activity.lead = updates.lead || undefined;
      } else if (field === "customer") {
        const referenceError = await validateReference(
          updates.customer,
          mongoose.models.Customer,
          Lead,
          "הלקוח",
        );
        if (referenceError) return res.status(400).json(referenceError);
        activity.customer = updates.customer || undefined;
      } else {
        activity[field] = updates[field];
      }
    }

    await activity.save();
    const [result] = await populateCustomerFallback([
      await populateRelations(Activity.findById(activity._id)),
    ]);
    res.status(200).json(result);
  } catch (error) {
    return sendError(res, error, "שגיאה בעדכון הפעילות");
  }
};

const deleteActivity = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: "מזהה פעילות לא תקין" });
    }

    const activity = await Activity.findById(req.params.id);
    if (!activity) {
      return res.status(404).json({ message: "הפעילות לא נמצאה" });
    }

    await activity.deleteOne();
    res.status(200).json({ message: "הפעילות נמחקה בהצלחה", id: req.params.id });
  } catch (error) {
    return sendError(res, error, "שגיאה במחיקת הפעילות");
  }
};

module.exports = {
  getActivities,
  getActivityById,
  createActivity,
  updateActivity,
  deleteActivity,
};
