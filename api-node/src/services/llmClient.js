

import axios from "axios";
import dotenv from "dotenv";
dotenv.config();

const baseURL = process.env.FASTAPI_BASE_URL || "http://localhost:8000";

function logReq(name, payload) {
  const size = JSON.stringify(payload || {}).length;
  console.log(`[llmClient] -> ${name} ${baseURL}/${name} (payload ~${size} bytes)`);
}

function logRes(name, extra = "") {
  console.log(`[llmClient] <- ${name} OK ${extra}`);
}

export async function classifyBatch(items, topicTaxonomy) {
  const normalized = (items || []).map((it, idx) => {
    if (typeof it === 'string') return { id: `i${idx}`, text: it };
    if (it && typeof it.text === 'string' && it.id) return it;
    return { id: `i${idx}`, text: String(it ?? '') };
  });

  const payload = { items: normalized, topic_taxonomy: topicTaxonomy };

  try {
    const { data } = await axios.post(`${baseURL}/classify`, payload);
    return data.items; 
  } catch (e) {
    const detail = e?.response?.data;
    console.error('[classifyBatch] 422/err payload:', JSON.stringify(payload).slice(0, 800));
    console.error('[classifyBatch] server said:', detail);
    throw e;
  }
}


export async function embedBatch(items) {
  logReq("embed", { n: items?.length });
  const { data } = await axios.post(`${baseURL}/embed`, { items });
  logRes("embed", `items=${data?.items?.length ?? 0}`);
  return data.items;
}

export async function clusterFromVectors(vectors, opts = {}) {
  const payload = { vectors, items: vectors, ...opts };
  logReq("cluster", { n: vectors?.length, opts });
  const { data } = await axios.post(`${baseURL}/cluster`, payload);
  logRes("cluster", `clusters=${data?.clusters?.length ?? 0}`);
  return data;
}

export async function summarizeCluster(clusterId, exemplars, allTexts) {
  const payload = { cluster_id: clusterId, exemplars, all_texts: allTexts };
  logReq("summarize_cluster", { cluster_id: clusterId, ex: exemplars?.length, all: allTexts?.length });
  const { data } = await axios.post(`${baseURL}/summarize_cluster`, payload);
  logRes("summarize_cluster");
  return data;
}

export async function hypothesize(clusterId, brief, exemplars) {
  const payload = { cluster_id: clusterId, brief, exemplars };
  logReq("hypothesize", { cluster_id: clusterId, ex: exemplars?.length });
  const { data } = await axios.post(`${baseURL}/hypothesize`, payload);
  logRes("hypothesize", `hyps=${data?.hypotheses?.length ?? 0}`);
  return data;
}
