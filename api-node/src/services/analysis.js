import mongoose from 'mongoose';
import Feedback from '../models/Feedback.js';
import Run from '../models/Run.js';
import Cluster from '../models/Cluster.js';
import ClusterMember from '../models/ClusterMember.js';
import Hypothesis from '../models/Hypothesis.js';
import {
  classifyBatch,
  embedBatch,
  clusterFromVectors,
  summarizeCluster,
  hypothesize
} from './llmClient.js';

const TOPICS = ['Bug Report','Feature Request','UI/UX','Performance','Pricing','Other'];



function computePercent(progress) {
  const { totals = {}, counts = {} } = progress || {};
  const totalFeedback  = totals.totalFeedback  || 0;
  const totalNegatives = totals.totalNegatives || 0;
  const clusters       = totals.clusters       || 0;
  const classified     = counts.classified     || 0;
  const embedded       = counts.embedded       || 0;
  const summarized     = counts.summarized     || 0;
  const hypothesized   = counts.hypothesized   || 0;

  let p = 0;
  if (totalFeedback  > 0) p += Math.floor(60 * (classified    / totalFeedback));
  if (totalNegatives > 0) p += Math.floor(20 * (embedded      / totalNegatives));
  if (clusters       > 0) p += Math.floor(10 * (summarized    / clusters));
  if (clusters       > 0) p += Math.floor(10 * (hypothesized  / clusters));
  return Math.min(99, Math.max(0, p)); 
}




const logStep = (step, info = "") => console.log(`[${new Date().toISOString()}] [analysis] ${step} ${info}`);


const STOPWORDS = new Set([
  'the','and','for','with','this','that','have','from','when','your','you','they','them','their','very','just','into','after','before','once','once','then','than','there','here','about','into','onto','will','would','could','should','cant','cannot','dont','doesnt','app','application','issue','issues','problem','problems','error','errors','crash','crashes'
]);

function extractKeywordsFromTexts(texts, limit = 5) {
  const freq = new Map();
  for (const t of texts || []) {
    const tokens = (t || '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(w => w && w.length > 3 && !STOPWORDS.has(w));
    for (const w of tokens) {
      freq.set(w, (freq.get(w) || 0) + 1);
    }
  }
  const sorted = Array.from(freq.entries()).sort((a, b) => b[1] - a[1]);
  return sorted.slice(0, limit).map(([w]) => w);
}

function buildBriefFromKeywords(keywords) {
  if (!keywords || !keywords.length) return 'Mixed complaints across multiple areas.';
  const ks = keywords.slice(0, 3);
  if (ks.length === 1) return `${ks[0]} related issues.`;
  if (ks.length === 2) return `${ks[0]} and ${ks[1]} related issues.`;
  return `${ks[0]}, ${ks[1]} and ${ks[2]} related issues.`;
}

export async function runClassification(runId, datasetId) {
  logStep("runClassification -> START", `run=${runId} dataset=${datasetId}`);

  const totalFeedback = await Feedback.countDocuments({ datasetId });
  await Run.findByIdAndUpdate(runId, {
    status: 'running',
    startedAt: new Date(),
    steps: ['classify'],
    $set: {
      'progress.phase': 'classify',
      'progress.totals.totalFeedback': totalFeedback,
      'progress.totals.totalNegatives': 0,
      'progress.totals.clusters': 0,
      'progress.counts.classified': 0,
      'progress.counts.embedded': 0,
      'progress.counts.summarized': 0,
      'progress.counts.hypothesized': 0,
      'progress.percent': 0
    }
  });

  const cursor = Feedback.find({ datasetId }, { text: 1 }).cursor();
  const BATCH = 100;

  let batchDocs = [];
  let classifiedSoFar = 0;

  const flushBatch = async () => {
    if (!batchDocs.length) return;

    const texts = batchDocs.map(b => b.text || "");
    logStep("runClassification -> CALL LLM /classify", `batch=${texts.length}`);

    const labeled = await classifyBatch(texts, TOPICS);

    const toCanonicalSent = (s) => {
      const v = (s || '').toString().toLowerCase();
      if (v === 'pos' || v === 'positive') return 'pos';
      if (v === 'neg' || v === 'negative') return 'neg';
      if (v === 'neu' || v === 'neutral') return 'neu';
      return 'neu';
    };

    const ops = batchDocs.map((src, i) => {
      const lbl = labeled[i] || {};
      return {
        updateOne: {
          filter: { _id: new mongoose.Types.ObjectId(src.id) },
          update: {
            $set: {
              topic: lbl.topic ?? (Array.isArray(lbl.topics) ? lbl.topics[0] : 'Other'),
              topics: lbl.topics ?? (lbl.topic ? [lbl.topic] : ['Other']),
              sentiment: toCanonicalSent(lbl.sentiment),
              conf: lbl.confidence ?? null
            }
          }
        }
      };
    });

    if (ops.length) await Feedback.bulkWrite(ops);

    classifiedSoFar += batchDocs.length;

    const p = computePercent({
      totals: { totalFeedback, totalNegatives: 0, clusters: 0 },
      counts: { classified: classifiedSoFar, embedded: 0, summarized: 0, hypothesized: 0 }
    });

    await Run.findByIdAndUpdate(runId, {
      $set: {
        'progress.counts.classified': classifiedSoFar,
        'progress.percent': p
      }
    });

    batchDocs = [];
  };

  for await (const doc of cursor) {
    batchDocs.push({ id: String(doc._id), text: doc.text });
    if (batchDocs.length >= BATCH) {
      await flushBatch();
    }
  }
  await flushBatch();

  const totalNegatives = await Feedback.countDocuments({ datasetId, sentiment: 'neg' });
  await Run.findByIdAndUpdate(runId, {
    $set: { 'progress.totals.totalNegatives': totalNegatives, 'progress.phase': 'embed' }
  });

  logStep("runClassification -> COMPLETED classification phase", `negatives=${totalNegatives}`);
  logStep("runClassification -> TRIGGER embed/cluster/hyp pipeline");

  await runEmbeddingsClusteringHypotheses(runId, datasetId);
}





export async function runEmbeddingsClusteringHypotheses(runId, datasetId) {
  logStep("runEmbeddingsClusteringHypotheses -> START", `run=${runId}`);


  await Run.findByIdAndUpdate(runId, {
    $push: { steps: 'embed' },
    $set:  { 'progress.phase': 'embed' }
  });

  const totalNegatives = await Feedback.countDocuments({ datasetId, sentiment: 'neg' });
  await Run.findByIdAndUpdate(runId, {
    $set: { 'progress.totals.totalNegatives': totalNegatives }
  });

  const negCursor = Feedback.find({ datasetId, sentiment: 'neg' }, { text: 1 }).cursor();
  const BATCH = 200;
  let batch = [];
  const setOps = [];
  let embeddedSoFar = 0;

  for await (const doc of negCursor) {
    batch.push({ id: String(doc._id), text: doc.text });
    if (batch.length >= BATCH) {
      logStep("runEmbeddingsClusteringHypotheses -> EMBEDDING phase start");

      const vecs = await embedBatch(batch);
      vecs.forEach(v => {
        setOps.push({
          updateOne: {
            filter: { _id: new mongoose.Types.ObjectId(v.id) },
            update: { $set: { vector: v.vector } }
          }
        });
      });
      if (setOps.length) await Feedback.bulkWrite(setOps.splice(0, setOps.length));

      embeddedSoFar += batch.length;

      const runDoc = await Run.findById(runId).lean();
      const p = computePercent({
        totals: runDoc?.progress?.totals || { totalFeedback: 0, totalNegatives: 0, clusters: 0 },
        counts: {
          classified: runDoc?.progress?.counts?.classified || 0,
          embedded: embeddedSoFar,
          summarized: runDoc?.progress?.counts?.summarized || 0,
          hypothesized: runDoc?.progress?.counts?.hypothesized || 0
        }
      });

      await Run.findByIdAndUpdate(runId, {
        $set: {
          'progress.counts.embedded': embeddedSoFar,
          'progress.percent': p
        }
      });

      batch = [];
    }
  }

  if (batch.length) {
    const vecs = await embedBatch(batch);
    const ops = vecs.map(v => ({
      updateOne: {
        filter: { _id: new mongoose.Types.ObjectId(v.id) },
        update: { $set: { vector: v.vector } }
      }
    }));
    if (ops.length) await Feedback.bulkWrite(ops);

    embeddedSoFar += batch.length;

    const runDoc = await Run.findById(runId).lean();
    const p = computePercent({
      totals: runDoc?.progress?.totals || { totalFeedback: 0, totalNegatives: 0, clusters: 0 },
      counts: {
        classified: runDoc?.progress?.counts?.classified || 0,
        embedded: embeddedSoFar,
        summarized: runDoc?.progress?.counts?.summarized || 0,
        hypothesized: runDoc?.progress?.counts?.hypothesized || 0
      }
    });

    await Run.findByIdAndUpdate(runId, {
      $set: {
        'progress.counts.embedded': embeddedSoFar,
        'progress.percent': p
      }
    });
  }

  await Run.findByIdAndUpdate(runId, {
    $push: { steps: 'cluster' },
    $set:  { 'progress.phase': 'cluster' }
  });

  const negs = await Feedback.find(
    { datasetId, sentiment: 'neg', vector: { $type: 'array' } },
    { vector: 1 }
  ).lean();

  const vectors = negs.map(n => ({ id: String(n._id), vector: n.vector }));
  logStep("runEmbeddingsClusteringHypotheses -> CLUSTERING phase start");

  let { clusters = [] } = await clusterFromVectors(vectors, { eps: 0.25, min_samples: 3 });

  if (clusters.length === 0 && vectors.length >= 3) {
    const retry = await clusterFromVectors(vectors, { eps: 0.40, min_samples: 2 });
    if (retry?.clusters?.length) clusters = retry.clusters;
  }

  await Run.findByIdAndUpdate(runId, {
    $set: { 'progress.totals.clusters': clusters.length }
  });


  const clusterIdMap = new Map();
  for (const c of clusters) {
    const clusterDoc = await Cluster.create({
      runId,
      label: null,
      size: c.member_ids.length,
      exemplarIds: c.exemplars.map(id => new mongoose.Types.ObjectId(id))
    });
    clusterIdMap.set(c.cluster_id, clusterDoc._id);

    const membersOps = c.member_ids.map((fid, idx) => ({
      insertOne: {
        document: {
          clusterId: clusterDoc._id,
          feedbackId: new mongoose.Types.ObjectId(fid),
          rank: idx
        }
      }
    }));
    if (membersOps.length) await ClusterMember.bulkWrite(membersOps);
  }

  {
    const runDoc = await Run.findById(runId).lean();
    const p = computePercent({
      totals: runDoc?.progress?.totals || { totalFeedback: 0, totalNegatives: 0, clusters: clusters.length },
      counts: runDoc?.progress?.counts || {}
    });
    await Run.findByIdAndUpdate(runId, {
      $set: { 'progress.percent': p }
    });
  }

  await Run.findByIdAndUpdate(runId, {
    $push: { steps: 'summarize' },
    $set:  { 'progress.phase': 'summarize' }
  });

  let summarizedSoFar = 0;
  let hypothesizedSoFar = 0;

  for (const c of clusters) {
    const cid = clusterIdMap.get(c.cluster_id);
    const exemplarDocs = await Feedback.find(
      { _id: { $in: c.exemplars.map(id => new mongoose.Types.ObjectId(id)) } },
      { text: 1 }
    ).lean();

    const memberDocs = await Feedback.find(
      { _id: { $in: c.member_ids.map(id => new mongoose.Types.ObjectId(id)) } },
      { text: 1 }
    ).limit(100).lean();

    const exemplarsText = exemplarDocs.map(d => d.text);
    const allTexts = memberDocs.map(d => d.text);

    logStep("runEmbeddingsClusteringHypotheses -> SUMMARIZE + HYPOTHESIZE phase start");

    let sum;
    try {
      sum = await summarizeCluster(c.cluster_id, exemplarsText, allTexts);
    } catch (err) {
      console.error('[analysis] summarizeCluster failed:', err);
      sum = null;
    }

    let brief = sum?.brief || null;
    let keywords = Array.isArray(sum?.keywords) ? sum.keywords.slice(0, 8) : [];

    if (!brief || !keywords.length) {
      const fallbackKeywords = extractKeywordsFromTexts(allTexts.length ? allTexts : exemplarsText, 6);
      if (!keywords.length) keywords = fallbackKeywords;
      if (!brief) brief = buildBriefFromKeywords(fallbackKeywords);
    }

    try {
      await Cluster.findByIdAndUpdate(cid, {
        $set: {
          brief: brief,
          keywords: keywords
        }
      });
      console.log(`[analysis] Saved brief/keywords for cluster ${cid}`);
    } catch (err) {
      console.error('[analysis] Failed to save cluster brief/keywords:', err);
    }
    summarizedSoFar += 1;

    await Run.findByIdAndUpdate(runId, {
      $set: {
        'progress.counts.summarized': summarizedSoFar,
        'progress.phase': 'hypothesize'
      }
    });

    let hyp;
    try {
      hyp = await hypothesize(c.cluster_id, brief || 'Unclear dominant issue for this cluster.', exemplarsText);
    } catch (err) {
      console.error('[analysis] hypothesize failed:', err);
      hyp = null;
    }

    if (hyp && Array.isArray(hyp.hypotheses) && hyp.hypotheses.length) {
      const hypOps = hyp.hypotheses.map(h => ({
        insertOne: {
          document: {
            clusterId: cid,
            text: `Cause: ${h.cause}. Why: ${h.why}`,
            confidence: h.confidence,
            ownerHint: h.owner_hint,
            quickChecks: h.quick_checks,
            evidenceIds: exemplarDocs.map(d => d._id)
          }
        }
      }));
      if (hypOps.length) await Hypothesis.bulkWrite(hypOps);
    }

    hypothesizedSoFar += 1;

    const runDoc = await Run.findById(runId).lean();
    const p = computePercent({
      totals: runDoc?.progress?.totals || { totalFeedback: 0, totalNegatives: 0, clusters: clusters.length },
      counts: {
        classified: runDoc?.progress?.counts?.classified || 0,
        embedded: runDoc?.progress?.counts?.embedded || 0,
        summarized: summarizedSoFar,
        hypothesized: hypothesizedSoFar
      }
    });

    await Run.findByIdAndUpdate(runId, {
      $set: {
        'progress.counts.hypothesized': hypothesizedSoFar,
        'progress.percent': p
      }
    });
  }
  logStep("runEmbeddingsClusteringHypotheses -> COMPLETED", `run=${runId}`);

  await Run.findByIdAndUpdate(runId, {
    status: 'completed',
    finishedAt: new Date(),
    $set: { 'progress.phase': 'completed', 'progress.percent': 100 }
  });
}
