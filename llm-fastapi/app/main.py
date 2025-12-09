from fastapi import FastAPI
from app.routers.classify import router as classify_router
from app.routers.embed import router as embed_router
from app.routers.cluster import router as cluster_router
from app.routers.summarize import router as summarize_router

from pathlib import Path
from dotenv import load_dotenv

app = FastAPI(title="LLM Microservice")

ENV_PATH = Path(__file__).resolve().parents[1] / ".env"
load_dotenv(dotenv_path=ENV_PATH)  

@app.get("/")
def root():
    return {"ok": True}

app.include_router(classify_router, tags=["classify"])
app.include_router(embed_router, tags=["embed"])
app.include_router(cluster_router, tags=["cluster"])
app.include_router(summarize_router, tags=["summarize"])
