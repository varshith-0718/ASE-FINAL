from fastapi import APIRouter
from pydantic import BaseModel
from typing import List
from sentence_transformers import SentenceTransformer

router = APIRouter()

_model = None
def get_model():
    global _model
    if _model is None:
        _model = SentenceTransformer("all-mpnet-base-v2")
    return _model

class ItemIn(BaseModel):
    id: str
    text: str

class EmbedIn(BaseModel):
    items: List[ItemIn]

class VecOut(BaseModel):
    id: str
    vector: List[float]

class EmbedOut(BaseModel):
    items: List[VecOut]

@router.post("/embed", response_model=EmbedOut)
def embed(req: EmbedIn):
    model = get_model()
    texts = [it.text for it in req.items]
    embs = model.encode(texts, normalize_embeddings=True).tolist()
    out = [{"id": req.items[i].id, "vector": embs[i]} for i in range(len(req.items))]
    return {"items": out}