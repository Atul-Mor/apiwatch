import mongoose from "mongoose";

const requiredFieldSchema = new mongoose.Schema(
  {
    path: { type: String, required: true, trim: true },
    type: {
      type: String,
      enum: ["string", "number", "boolean", "object", "array", "null"],
      required: true,
    },
  },
  { _id: false },
);

const baselineSchema = new mongoose.Schema(
  {
    status: Number,
    responseBody: mongoose.Schema.Types.Mixed,
    savedAt: Date,
  },
  { _id: false },
);

const apiCheckSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    url: { type: String, required: true, trim: true },
    expectedStatus: { type: Number, default: 200, min: 100, max: 599 },
    requiredFields: { type: [requiredFieldSchema], default: [] },
    baseline: { type: baselineSchema, default: undefined },
    results: {
      type: [
        new mongoose.Schema(
          {
            runAt: { type: Date, default: Date.now },
            status: { type: Number, default: null },
            durationMs: { type: Number, default: null },
            responseReceived: { type: Boolean, default: false },
            responseBody: mongoose.Schema.Types.Mixed,
            passed: { type: Boolean, required: true },
            errors: { type: [String], default: [] },
            explanation: { type: String, default: "" },
            comparison: {
              matches: { type: Boolean, default: null },
              changes: { type: [mongoose.Schema.Types.Mixed], default: [] },
            },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export default mongoose.model("ApiCheck", apiCheckSchema);
