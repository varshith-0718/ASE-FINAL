import mongoose from 'mongoose';
const { Schema, model, Types } = mongoose;

const HypothesisSchema = new Schema({
  clusterId: { type: Types.ObjectId, index: true, required: true },
  text: String,
  confidence: Number,
  ownerHint: String,
  quickChecks: [String],
  evidenceIds: [Types.ObjectId]
}, { timestamps: true });

export default model('Hypothesis', HypothesisSchema);