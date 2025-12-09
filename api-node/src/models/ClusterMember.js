import mongoose from 'mongoose';
const { Schema, model, Types } = mongoose;

const ClusterMemberSchema = new Schema({
  clusterId: { 
    type: Types.ObjectId, 
    index: true, 
    required: true 
  },
  feedbackId: { 
    type: Types.ObjectId, 
    index: true, 
    required: true 
  },
  rank: Number
}, { timestamps: true });

export default model('ClusterMember', ClusterMemberSchema);