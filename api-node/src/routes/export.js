import express from 'express';
import mongoose from 'mongoose';
import Feedback from '../models/Feedback.js';
import { format } from '@fast-csv/format';

const router = express.Router();

router.get('/json/:datasetId', async (req, res) => {
  const { datasetId } = req.params;
  const docs = await Feedback.find({ datasetId: new mongoose.Types.ObjectId(datasetId) })
    .select({ text: 1, topics: 1, sentiment: 1, conf: 1, source: 1, ts: 1 })
    .lean();
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="feedback_${datasetId}.json"`);
  res.send(JSON.stringify(docs));
});

router.get('/csv/:datasetId', async (req, res) => {
  const { datasetId } = req.params;

  const cursor = Feedback.find({ datasetId: new mongoose.Types.ObjectId(datasetId) })
    .select({ text: 1, topics: 1, sentiment: 1, conf: 1, source: 1, ts: 1 })
    .lean()
    .cursor();

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="feedback_${datasetId}.csv"`);

  const csvStream = format({ headers: true });
  csvStream.pipe(res);

  for await (const doc of cursor) {
    csvStream.write({
      text: doc.text,
      topics: (doc.topics || []).join('|'),
      sentiment: doc.sentiment || '',
      confidence: doc.conf ?? '',
      source: doc.source || '',
      ts: doc.ts ? new Date(doc.ts).toISOString() : ''
    });
  }
  csvStream.end();
});

export default router;