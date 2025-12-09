import mongoose from 'mongoose';
const { Schema, model, Types } = mongoose;

const CorrectionSchema = new Schema({
  feedbackId: { type: Types.ObjectId, index: true, required: true },
  field: { type: String, enum: ['topics','sentiment'], required: true },
  oldVal: Schema.Types.Mixed,
  newVal: Schema.Types.Mixed,
  userId: String
}, { timestamps: true });

export default model('Correction', CorrectionSchema);