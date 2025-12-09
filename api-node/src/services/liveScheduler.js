import Dataset from '../models/Dataset.js';
import Run from '../models/Run.js';
import { runClassification } from './analysis.js';

const WINDOW_MS = 5 * 60 * 1000;

export function startLiveScheduler() {
  setInterval(async () => {
    const now = Date.now();
    const cutoff = new Date(now - WINDOW_MS);

    try {
      const datasets = await Dataset.find({
        source: 'live',
        createdAt: { $lte: cutoff }
      }).lean();

      for (const ds of datasets) {
        const existingRun = await Run.findOne({ datasetId: ds._id });
        if (existingRun) continue;

        const run = await Run.create({
          datasetId: ds._id,
          status: 'queued',
          createdAt: new Date()
        });

        await runClassification(run._id, ds._id);

        await Run.findByIdAndUpdate(run._id, {
          status: 'completed',
          finishedAt: new Date()
        });
      }
    } catch (err) {
      console.error('[liveScheduler] error', err);
    }
  }, WINDOW_MS);
}