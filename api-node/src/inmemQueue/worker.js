import { dequeue } from './queue.js';
import { runClassification } from '../services/analysis.js';

export function startWorker() {
    setInterval(async () => {
        const job = dequeue();
        if (!job) return;
        try {
        if (job.type === 'classify') {
            await runClassification(job.runId, job.datasetId);
        }
        } catch (e) {
        console.error('[worker] job failed', e);
        }
    }, 1000);
}
