import express from 'express';
import Dataset from '../models/Dataset.js';
import Feedback from '../models/Feedback.js';

const router = express.Router();



async function getOrCreateLiveBucket() {
  const now = new Date();
  const bucketMs = 5 * 60 * 1000;
  const bucketStart = new Date(Math.floor(now.getTime() / bucketMs) * bucketMs);

  let ds = await Dataset.findOne({
    sourceType: 'live',
    bucketStart,
  });

  if (!ds) {
    ds = await Dataset.create({
      name: `Live feedback ${bucketStart.toISOString()}`,
      sourceType: 'live',
      bucketStart,
    });
  }
  return ds;
}

router.post('/', async (req, res, next) => {
  try {
    const { text, userId, channel } = req.body;
    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'text is required' });
    }

    const bucket = await getOrCreateLiveBucket();

    const fb = await Feedback.create({
      datasetId: bucket._id,
      text: text.trim(),
      source: channel || 'live_form',
      ingestSource: 'live_app',
      extId: userId || undefined,
      ts: new Date(),
    });

    return res.status(201).json({
      id: fb._id,
      datasetId: bucket._id,
      createdAt: fb.ts || fb.createdAt,
    });
  } catch (err) {
    next(err);
  }
});

router.get('/', async (req, res, next) => {
  try {
      const limit = Math.min(parseInt(req.query.limit || '100', 10), 500);
  
      const docs = await Feedback.find(
        { ingestSource: 'live_app' },       
        { text: 1, ts: 1, source: 1 }
      )
        .sort({ ts: -1 })
        .limit(limit)
        .lean();
  
      const out = docs.map(d => ({
        id: d._id,
        text: d.text,
        source: d.source || 'unknown',
        ts: d.ts || d.createdAt
      }));
  
      res.json(out);
    } catch (err) {
      next(err);
    }
});

export default router;