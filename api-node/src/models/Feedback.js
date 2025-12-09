import mongoose from 'mongoose';
const { Schema, model, Types } = mongoose;

const FeedbackSchema = new Schema(
    {
        datasetId: { 
            type: Types.ObjectId, 
            index: true, 
            required: true 
        },
        extId: String,
        text: { 
            type: String, 
            required: true 
        },
        source: String,
        ingestSource: {
            type: String,
            enum: ['csv', 'live_app'],
            default: 'csv'
        },
        ts: Date,
        meta: Schema.Types.Mixed,
        topics: [String],
        sentiment: { type: String, enum: ['pos','neg','neu'] },
        conf: Number,
        vector: [Number],
        sentimentConfidence: { type: Number, default: null },
        topicConfidences: [{ type: Number, default: null }],
    },
    { timestamps: true }

);

FeedbackSchema.index({ datasetId: 1, sentiment: 1 });
FeedbackSchema.index({ datasetId: 1, topics: 1 });
FeedbackSchema.index({ datasetId: 1, createdAt: -1 });
FeedbackSchema.index({ text: 'text' });

export default model('Feedback', FeedbackSchema);
