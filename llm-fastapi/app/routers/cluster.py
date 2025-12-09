from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Dict, Any
import numpy as np
from sklearn.cluster import DBSCAN

router = APIRouter()

class VecIn(BaseModel):
    id: str
    vector: List[float]

class ClusterIn(BaseModel):
    items: List[VecIn]
    eps: float = 0.25       
    min_samples: int = 3  

class Cluster(BaseModel):
    cluster_id: int
    member_ids: List[str]
    exemplars: List[str] 

class ClusterOut(BaseModel):
    clusters: List[Cluster]
    noise_ids: List[str]    

@router.post("/cluster", response_model=ClusterOut)
def cluster(req: ClusterIn):
    if not req.items:
        return {"clusters": [], "noise_ids": []}

    X = np.array([it.vector for it in req.items], dtype=np.float32)
    db = DBSCAN(eps=req.eps, min_samples=req.min_samples, metric='cosine').fit(X)
    labels = db.labels_  

    by_label: Dict[int, List[int]] = {}
    for idx, lab in enumerate(labels):
        by_label.setdefault(int(lab), []).append(idx)

    clusters = []
    noise_ids = []
    for lab, idxs in by_label.items():
        if lab == -1:
            noise_ids.extend([req.items[i].id for i in idxs])
            continue
        sub = X[idxs]
        sims = sub @ sub.T
        avg = sims.mean(axis=1)
        order = np.argsort(-avg) 
        top = [req.items[idxs[i]].id for i in order[: min(3, len(idxs))]]

        clusters.append({
            "cluster_id": int(lab),
            "member_ids": [req.items[i].id for i in idxs],
            "exemplars": top
        })

    clusters.sort(key=lambda c: len(c["member_ids"]), reverse=True)
    return {"clusters": clusters, "noise_ids": noise_ids}