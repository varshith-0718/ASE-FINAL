from fastapi import APIRouter
from pydantic import BaseModel
from typing import List, Literal

router = APIRouter()

class ItemIn(BaseModel):
    id: str
    text: str

class ClassifyIn(BaseModel):
    items: List[ItemIn]
    topic_taxonomy: List[str]

class ItemOut(BaseModel):
    id: str
    topics: List[str]
    sentiment: Literal['pos','neg','neu']
    confidence: float

class ClassifyOut(BaseModel):
    items: List[ItemOut]

@router.post("/classify", response_model=ClassifyOut)
def classify(req: ClassifyIn):
    out = []
    for it in req.items:
        txt = it.text.lower()
        topics = []
        if any(k in txt for k in ["crash","error","bug","fail"]):
            topics.append("Bug Report")
        if any(k in txt for k in ["slow","lag","performance"]):
            topics.append("Performance")
        if any(k in txt for k in ["ui","ux","design","layout"]):
            topics.append("UI/UX")
        if any(k in txt for k in ["feature","add","support","please include"]):
            topics.append("Feature Request")
        if any(k in txt for k in ["price","pricing","expensive","cost"]):
            topics.append("Pricing")
        if not topics:
            topics.append("Other")

        if any(k in txt for k in ["love","great","awesome","good","nice","fast"]):
            sentiment = "pos"
        elif any(k in txt for k in ["hate","bad","terrible","awful","crash","slow","bug"]):
            sentiment = "neg"
        else:
            sentiment = "neu"

        out.append({
            "id": it.id,
            "topics": list({t for t in topics if t in req.topic_taxonomy}) or ["Other"],
            "sentiment": sentiment,
            "confidence": 0.75
        })
    return {"items": out}
