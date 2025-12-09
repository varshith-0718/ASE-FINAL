import express from 'express';
import Run from '../models/Run.js';
import { enqueue } from '../inmemQueue/queue.js';
import mongoose from 'mongoose';
import { getRunSummary } from '../services/summary.js';
import Dataset from "../models/Dataset.js";
import { runClassification } from "../services/analysis.js";


const router = express.Router();


router.post("/:datasetId", async (req, res) => {
  try {
    const { datasetId } = req.params;

    const ds = await Dataset.findById(datasetId).lean();
    if (!ds) return res.status(404).json({ error: "Dataset not found" });

    // block if a run already exists (queued/running/completed)
    const existing = await Run.findOne({ datasetId }).sort({ createdAt: -1 }).lean();
    if (existing && ["queued", "running", "completed"].includes(existing.status)) {
      console.log(`[runs] REJECT start; existing ${existing.status} run=${existing._id}`);
      return res
        .status(409)
        .json({ error: "Run already exists", runId: String(existing._id), status: existing.status });
    }

    const run = await Run.create({
      datasetId,
      status: "queued",
      steps: [],
      progress: {
        phase: "queued",
        totals: { totalFeedback: 0, totalNegatives: 0, clusters: 0 },
        counts: { classified: 0, embedded: 0, summarized: 0, hypothesized: 0 },
        percent: 0
      },
      startedAt: null,
      finishedAt: null
    });

    console.log(`[runs] CREATED run=${run._id} for dataset=${datasetId}`);

    setImmediate(async () => {
      try {
        console.log(`[runs] START pipeline run=${run._id}`);
        await runClassification(String(run._id), String(datasetId));
        console.log(`[runs] DONE pipeline run=${run._id}`);
      } catch (err) {
        console.error("[runs] PIPELINE FAILED:", err);
        await Run.findByIdAndUpdate(run._id, { status: "failed", $set: { "progress.phase": "failed" } });
      }
    });

    return res.json({ _id: run._id, datasetId: String(datasetId) });
  } catch (e) {
    console.error("[runs] start error:", e);
    return res.status(500).json({ error: "Failed to start run" });
  }
});






router.get('/status/:runId', async (req, res) => {
  const run = await Run.findById(req.params.runId);
  res.json(run);
});


router.get('/:runId/summary', async (req, res) => {
  try {
    const { runId } = req.params;
    if (!mongoose.isValidObjectId(runId)) {
      return res.status(400).json({ error: 'Invalid runId' });
    }
    const run = await Run.findById(runId);
    if (!run) return res.status(404).json({ error: 'Run not found' });

    const summary = await getRunSummary(runId, run.datasetId);
    res.json({
      run,
      summary,
      summaryText: summary.summaryText,
      totalFeedback: summary.totalFeedback
    });
  } catch (err) {
    console.error('[runs/summary] error', err);
    res.status(500).json({ error: 'Failed to build summary', detail: String(err?.message || err) });
  }
});

router.get("/latest/:datasetId", async (req, res) => {
  try {
    const { datasetId } = req.params;
    const run = await Run.findOne({ datasetId }).sort({ createdAt: -1 }).lean();
    if (!run) return res.status(404).json({ error: "No runs" });
    return res.json({
      _id: String(run._id),
      status: run.status,
      percent: run?.progress?.percent ?? 0,
      phase: run?.progress?.phase ?? "queued",
      createdAt: run.createdAt,
      finishedAt: run.finishedAt
    });
  } catch (e) {
    console.error("[runs] latest error:", e);
    return res.status(500).json({ error: "Failed to load latest run" });
  }
});



export default router;
