import mongoose from 'mongoose';
const { Schema, model, Types } = mongoose;

const RunSchema = new Schema(
  {
    datasetId: { type: Types.ObjectId, index: true, required: true },
    status: { type: String, enum: ['queued','running','completed','failed'], default: 'queued' },
    steps: [String],
    startedAt: Date,
    finishedAt: Date,
    error: String,
    progress: {
      percent: { type: Number, default: 0 },                 
      phase:   { type: String, default: 'queued' },
      totals: {
        totalFeedback:   { type: Number, default: 0 },
        totalNegatives:  { type: Number, default: 0 },
        clusters:        { type: Number, default: 0 }
      },
      counts: {
        classified:    { type: Number, default: 0 },
        embedded:      { type: Number, default: 0 },
        summarized:    { type: Number, default: 0 },
        hypothesized:  { type: Number, default: 0 }
      }
    }
  },
  { timestamps: true }
);

export default model('Run', RunSchema);
