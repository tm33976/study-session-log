import mongoose from "mongoose";

const goalSchema = new mongoose.Schema({
  subject: { type: String, required: true, trim: true, maxlength: 80 },
  subjectKey: { type: String, required: true },
  targetMinutes: { type: Number, required: true, min: 1, max: 10080 },
  weekStart: { type: Date, required: true },
});

goalSchema.index({ weekStart: 1, subjectKey: 1 }, { unique: true });

export const Goal = mongoose.model("Goal", goalSchema);
