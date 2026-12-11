import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema({
  subject: { type: String, required: true, trim: true, maxlength: 80 },
  topic: { type: String, required: true, trim: true, maxlength: 160 },
  minutes: {
    type: Number,
    required: true,
    min: 1,
    max: 600,
    validate: {
      validator: Number.isInteger,
      message: "minutes must be a whole number from 1 to 600",
    },
  },
  note: { type: String, trim: true, maxlength: 2000, default: "" },
  nextTime: { type: String, trim: true, maxlength: 300, default: "" },
  mistake: { type: String, trim: true, maxlength: 500, default: "" },
  mistakeFixed: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now },
});

sessionSchema.index({ subject: 1, createdAt: -1 });

export const Session = mongoose.model("Session", sessionSchema);
