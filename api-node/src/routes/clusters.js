import express from 'express';
import Cluster from '../models/Cluster.js';
import ClusterMember from '../models/ClusterMember.js';
import Hypothesis from '../models/Hypothesis.js';
import Feedback from '../models/Feedback.js';
import mongoose from 'mongoose';

const router = express.Router();



router.get('/run/:runId', async (req, res) => {
    const runId = req.params.runId;
    const clusters = await Cluster.find({ runId }).lean();

    const ids = clusters.map(c => c._id);
    const hypCounts = await Hypothesis.aggregate([
        { $match: { clusterId: { $in: ids } } },
        { $group: { _id: '$clusterId', count: { $sum: 1 } } }
    ]);

    const hypMap = Object.fromEntries(hypCounts.map(h => [String(h._id), h.count]));

    const out = clusters.map(c => ({
        _id: c._id,
        size: c.size,
        brief: c.brief || null,
        keywords: c.keywords || [],
        hypothesesCount: hypMap[String(c._id)] || 0,
        exemplarIds: c.exemplarIds || [],
        negRatio: typeof c.negRatio === 'number' ? c.negRatio : 1
    }));

    res.json(out);
});


router.get('/:clusterId', async (req, res) => {
    try {
        const clusterId = req.params.clusterId;
        const cluster = await Cluster.findById(clusterId).lean();
        if (!cluster) return res.status(404).json({ error: 'Cluster not found' });

        const hypotheses = await Hypothesis.find({ clusterId }).lean();

        const exemplars = await Feedback.find(
        { _id: { $in: cluster.exemplarIds || [] } },
        { text: 1, sentiment: 1, topics: 1 }
        ).lean();

        const members = await ClusterMember.find({ clusterId })
        .limit(10)
        .populate('feedbackId', 'text sentiment topics')
        .lean();

        const memberFeedbacks = members.map(m => ({
        text: m.feedbackId?.text,
        sentiment: m.feedbackId?.sentiment,
        topics: m.feedbackId?.topics
        }));

        res.json({
        clusterId,
        size: cluster.size,
        brief: cluster.brief || null,
        keywords: cluster.keywords || [],
        hypotheses,
        exemplars,
        members: memberFeedbacks
        });
    } catch (err) {
        console.error('[clusters:getById]', err);
        res.status(500).json({ error: 'Failed to fetch cluster details' });
    }
});


export default router;