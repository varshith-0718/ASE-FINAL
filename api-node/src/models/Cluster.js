import mongoose from 'mongoose';
const { Schema, model, Types } = mongoose;

const ClusterSchema = new Schema({
  runId: { 
    type: Types.ObjectId, 
    index: true, 
    required: true 
  },
  label: String,             
  size: Number,
  negRatio: Number,           
  exemplarIds: [Types.ObjectId],
  brief: { type: String, default: null },
  keywords: { type: [String], default: [] },
  negRatio: { type: Number, default: 1 }, 
}, { timestamps: true });

export default model('Cluster', ClusterSchema);