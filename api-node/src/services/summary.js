import mongoose from 'mongoose';
import Feedback from '../models/Feedback.js';
import Cluster from '../models/Cluster.js';

function buildRunSummaryText({ sentiments, topics, clustersCount, total }) {
  if (!total || total === 0) {
    return 'No feedback was analyzed in this run.';
  }

  const pos = sentiments.pos || 0;
  const neg = sentiments.neg || 0;
  const neu = sentiments.neu || 0;

  const toPct = (n) => Math.round((n / total) * 100);

  const topTopics = [...topics]
    .sort((a, b) => (b.count || 0) - (a.count || 0))
    .slice(0, 2);

  const dominantSentiment =
    neg >= pos && neg >= neu ? 'negative'
      : pos >= neu ? 'positive'
      : 'neutral';

  const parts = [];

  parts.push(
    `This run analyzed ${total} feedback item${total !== 1 ? 's' : ''}.`
  );

  parts.push(
    `Sentiment mix: ${toPct(pos)}% positive, ${toPct(neu)}% neutral, ${toPct(neg)}% negative (overall mostly ${dominantSentiment}).`
  );

  if (topTopics.length > 0) {
    const topicNames = topTopics.map(t => t.topic).join(' and ');
    parts.push(`Top topics: ${topicNames}.`);
  }

  if (clustersCount && clustersCount > 0) {
    parts.push(
      `${clustersCount} cluster${clustersCount > 1 ? 's were' : ' was'} detected, grouping related negative feedback into areas to investigate.`
    );
  }

  return parts.join(' ');
}

export async function getRunSummary(runId, datasetId) {
  const sentAgg = await Feedback.aggregate([
    { $match: { datasetId: new mongoose.Types.ObjectId(datasetId) } },
    { $group: { _id: '$sentiment', n: { $sum: 1 } } }
  ]);

  const sentiments = { pos: 0, neg: 0, neu: 0 };
  for (const row of sentAgg) {
    const raw = (row?._id || 'neu').toString().toLowerCase();
    const key = raw === 'positive' ? 'pos'
            : raw === 'negative' ? 'neg'
            : raw === 'neutral'  ? 'neu'
            : raw;
    if (key === 'pos' || key === 'neg' || key === 'neu') {
      sentiments[key] = row.n || 0;
    }
  }

  const totalFeedback = sentiments.pos + sentiments.neg + sentiments.neu;

  const topicsAgg = await Feedback.aggregate([
    { $match: { datasetId: new mongoose.Types.ObjectId(datasetId) } },
    { $unwind: { path: '$topics', preserveNullAndEmptyArrays: true } },
    {
      $group: {
        _id: {
          $cond: [{ $ifNull: ['$topics', false] }, '$topics', 'Other']
        },
        n: { $sum: 1 }
      }
    },
    { $sort: { n: -1 } }
  ]);

  const clustersCount = await Cluster.countDocuments({
    runId: new mongoose.Types.ObjectId(runId)
  });

  const topics = topicsAgg.map(t => ({ topic: t._id, count: t.n }));

  const summaryText = buildRunSummaryText({
    sentiments,
    topics,
    clustersCount,
    total: totalFeedback
  });

  return {
    sentiments,
    topics,
    clustersCount,
    totalFeedback,
    summaryText
  };
}
