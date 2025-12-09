import express from 'express';
import mongoose from 'mongoose';
import Feedback from '../models/Feedback.js';
import Correction from '../models/Correction.js';

const router = express.Router();

router.post('/', async (req, res) => {
  const { feedbackId, field, newVal, userId } = req.body;
  if (!feedbackId || !field) return res.status(400).json({ error: 'feedbackId and field required' });

  const _id = new mongoose.Types.ObjectId(feedbackId);
  const doc = await Feedback.findById(_id);
  if (!doc) return res.status(404).json({ error: 'feedback not found' });

  const oldVal = field === 'topics' ? (doc.topics || []) : doc.sentiment;
  const update = field === 'topics' ? { topics: newVal } : { sentiment: newVal };

  await Feedback.updateOne({ _id }, { $set: update });
  const corr = await Correction.create({ feedbackId: _id, field, oldVal, newVal, userId });
  res.json({ ok: true, correction: corr });
});

export default router;