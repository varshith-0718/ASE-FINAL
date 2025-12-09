import express from 'express';
import Dataset from '../models/Dataset.js';
import Feedback from '../models/Feedback.js';

const router = express.Router();
const BUCKET_WINDOW_MS = 5 * 60 * 1000;

let currentBucket = null;

async function getOrCreateCurrentBucket() {
    const now = Date.now();

  if (!currentBucket || now - currentBucket.startedAt > BUCKET_WINDOW_MS) {
    const name = `Live feedback ${new Date().toISOString().slice(0, 16)}`;

    const ds = await Dataset.create({
      name,
      ownerId: 'live-stream',
      sourceType: 'live',         
      createdAt: new Date()
    });

    currentBucket = {
      datasetId: ds._id,
      startedAt: now
    };
  }

  return currentBucket;
}

router.post('/feedback', async (req, res, next) => {
  try {
    const { text, source } = req.body;

    if (!text || !text.trim()) {
      return res.status(400).json({ error: 'text is required' });
    }

    const bucket = await getOrCreateCurrentBucket();
    const doc = await Feedback.create({
      datasetId: bucket.datasetId,
      text: text.trim(),
      source: source || 'live_form',   
      ingestSource: 'live_app',
      ts: new Date()
    });

    res.status(201).json({
      id: doc._id,
      datasetId: bucket.datasetId
    });
  } catch (err) {
    console.error(err);
    next(err);
  }
});


router.get('/feedback', async (req, res, next) => {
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