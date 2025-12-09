import mongoose from 'mongoose';
const { Schema, model } = mongoose;

const DatasetSchema = new Schema({
  name: { type: String, required: true },
  ownerId: { type: String },
  createdAt: { type: Date, default: Date.now },

  sourceType: { type: String, enum: ['manual', 'live'], default: 'manual' },
  bucketStart: { type: Date }, 
});

export default model('Dataset', DatasetSchema);
