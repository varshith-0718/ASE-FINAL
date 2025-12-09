import express from 'express';
import Feedback from '../models/Feedback.js';
import mongoose from 'mongoose';
import Run from '../models/Run.js';

const router = express.Router();

router.get('/:datasetId', async (req, res) => {
  const { datasetId } = req.params;
  const { topic, sentiment, q } = req.query;
  const page = Math.max(parseInt(req.query.page || '1', 10), 1);
  const pageSize = Math.min(Math.max(parseInt(req.query.pageSize || '50', 10), 1), 200);

  const match = { datasetId: new mongoose.Types.ObjectId(datasetId) };
  if (sentiment) match.sentiment = sentiment;
  if (topic) match.topics = topic;

  let cursor = Feedback.find(match, { text: 1, topics: 1, sentiment: 1, conf: 1, createdAt: 1 });

  if (q && q.trim()) {
    cursor = Feedback.find(
      { ...match, $text: { $search: q } },
      { text: 1, topics: 1, sentiment: 1, conf: 1, createdAt: 1, score: { $meta: 'textScore' } }
    ).sort({ score: { $meta: 'textScore' } });
  } else {
    cursor = cursor.sort({ createdAt: -1 });
  }

  const total = await Feedback.countDocuments(match);
  const rows = await cursor.skip((page - 1) * pageSize).limit(pageSize).lean();

  res.json({
    page, pageSize, total,
    rows
  });
});


router.get('/run/:runId/sample', async (req, res) => {
  try {
    const n = parseInt(req.query.n) || 50;
    const runId = req.params.runId;
    const run = await Run.findById(runId);
    if (!run) return res.status(404).json({ error: 'Run not found' });

    const datasetId = run.datasetId;
    const sample = await Feedback.aggregate([
      { $match: { datasetId: new mongoose.Types.ObjectId(datasetId) } },
      { $sample: { size: n } },
      { $project: { text: 1, topics: 1, sentiment: 1, sentimentConfidence: 1 } }
    ]);

    res.json({ count: sample.length, sample });
  } catch (err) {
    console.error('[feedback:sample]', err);
    res.status(500).json({ error: 'Failed to fetch sample feedback' });
  }
});

export default router;