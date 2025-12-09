import logging, json, re
from typing import List, Dict
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from transformers import AutoTokenizer, AutoModelForSeq2SeqLM, pipeline
from sklearn.feature_extraction.text import CountVectorizer
import numpy as np

router = APIRouter()
logger = logging.getLogger("summarize_hf")
if not logger.handlers:
    import sys
    h = logging.StreamHandler(sys.stdout)
    h.setFormatter(logging.Formatter("[%(levelname)s] %(asctime)s %(name)s: %(message)s"))
    logger.addHandler(h)
logger.setLevel(logging.INFO)

# --------- HF model ----------
_MODEL_NAME = "google/flan-t5-base"
_hf_pipe = None

def get_pipe():
    global _hf_pipe
    if _hf_pipe is None:
        logger.info("Loading HF model: %s (CPU)", _MODEL_NAME)
        tok = AutoTokenizer.from_pretrained(_MODEL_NAME)
        mdl = AutoModelForSeq2SeqLM.from_pretrained(_MODEL_NAME)
        _hf_pipe = pipeline(
            "text2text-generation",
            model=mdl,
            tokenizer=tok,
            device=-1  
        )
    return _hf_pipe

# -------------------- Schemas --------------------
class SummarizeIn(BaseModel):
    cluster_id: int | str
    exemplars: List[str]
    all_texts: List[str]

class SummarizeOut(BaseModel):
    cluster_id: int | str
    brief: str
    keywords: List[str]

class HypoIn(BaseModel):
    cluster_id: int | str
    brief: str
    exemplars: List[str]

class Hypothesis(BaseModel):
    cause: str
    why: str
    confidence: float
    owner_hint: str
    quick_checks: List[str]

class HypoOut(BaseModel):
    cluster_id: int | str
    hypotheses: List[Hypothesis]

# -------------------- Helpers --------------------
def truncate_tokens(text: str, max_chars: int = 1200) -> str:
    return (text or "")[:max_chars]

def keywords_from_texts(texts: List[str], top_k: int = 8) -> List[str]:
    if not texts:
        return []
    vec = CountVectorizer(stop_words="english", max_df=0.85, min_df=1, ngram_range=(1,2))
    X = vec.fit_transform(texts)
    sums = np.asarray(X.sum(axis=0)).ravel()
    terms = vec.get_feature_names_out()
    idx = np.argsort(-sums)
    out = []
    for i in idx[: 3*top_k]:
        t = terms[i]
        if len(t) < 3: 
            continue
        if t in {"app","apps","please","would","nice","really"}:
            continue
        out.append(t)
        if len(out) >= top_k:
            break
    return out

def run_flan(prompt: str, max_new_tokens=192, num_beams=2) -> str:
    pipe = get_pipe()
    result = pipe(
        prompt,
        max_new_tokens=max_new_tokens,
        num_beams=num_beams,
        do_sample=False,
        clean_up_tokenization_spaces=True
    )[0]["generated_text"]
    return result.strip()

def extract_json(raw: str) -> Dict:
    try:
        return json.loads(raw)
    except Exception:
        pass
    m = re.search(r"\{.*\}", raw, flags=re.DOTALL)
    if m:
        try:
            return json.loads(m.group(0))
        except Exception:
            pass
    return {"brief": raw[:400], "keywords": []}

# -------------------- Endpoints --------------------
@router.post("/summarize_cluster", response_model=SummarizeOut)
def summarize(req: SummarizeIn):
    logger.info("summarize_cluster(HF): cid=%s ex=%d samples=%d",
                req.cluster_id, len(req.exemplars or []), len(req.all_texts or []))
    try:
        exemplars = (req.exemplars or [])[:5]
        samples   = (req.all_texts or [])[:50]
        joined = "\n- ".join(exemplars + samples)[:2000]
        prompt = (
            "You are summarizing a cluster of user complaints. "
            "Write a concise 2-3 sentence summary and list up to 8 keywords. "
            "Respond ONLY as JSON with keys: brief (string), keywords (array of strings).\n\n"
            f"Cluster items:\n- {truncate_tokens(joined, 2000)}"
        )
        raw = run_flan(prompt, max_new_tokens=200, num_beams=2)
        data = extract_json(raw)
        brief = (data.get("brief") or "").strip()
        keywords = data.get("keywords")
        if not isinstance(keywords, list) or len(keywords) == 0:
            keywords = keywords_from_texts(exemplars + samples, top_k=8)
        return {"cluster_id": req.cluster_id, "brief": brief, "keywords": keywords[:8]}
    except Exception as e:
        logger.exception("summarize_cluster failed: %s", e)
        raise HTTPException(status_code=500, detail=f"summarize_cluster failed: {e}")

@router.post("/hypothesize", response_model=HypoOut)
def hypothesize(req: HypoIn):
    logger.info("hypothesize(HF): cid=%s ex=%d", req.cluster_id, len(req.exemplars or []))
    try:
        exemplars = (req.exemplars or [])[:5]
        prompt = (
            "You are a software triage assistant. "
            "Given a brief and exemplar user complaints for a single problem cluster, "
            "propose 1-3 plausible root-cause hypotheses. "
            "Each hypothesis must include: cause, why, owner_hint (Backend/Android/iOS/Web/Frontend/Design/Product), "
            "quick_checks (2-5 diagnostics), confidence (0.0-1.0). "
            "Respond ONLY as JSON with key 'hypotheses' (array).\n\n"
            f"Brief:\n{truncate_tokens(req.brief, 600)}\n\n"
            f"Exemplars:\n- " + "\n- ".join(exemplars)
        )
        raw = run_flan(prompt, max_new_tokens=256, num_beams=2)
        data = extract_json(raw)
        hyps = data.get("hypotheses") or []

        out = []
        for h in hyps[:3]:
            out.append({
                "cause": str(h.get("cause","")).strip(),
                "why": str(h.get("why","")).strip(),
                "confidence": float(h.get("confidence", 0.5)),
                "owner_hint": str(h.get("owner_hint","Product")).strip()[:30],
                "quick_checks": [str(x) for x in (h.get("quick_checks") or [])][:5]
            })

        if not out:
            out = [{
                "cause":"Insufficient signal",
                "why":"The cluster brief and exemplars lack consistent technical indicators.",
                "confidence": 0.3,
                "owner_hint":"Product",
                "quick_checks":["Collect more examples","Attempt reproducible steps","Check recent releases touching this area"]
            }]
        return {"cluster_id": req.cluster_id, "hypotheses": out}
    except Exception as e:
        logger.exception("hypothesize failed: %s", e)
        raise HTTPException(status_code=500, detail=f"hypothesize failed: {e}")
