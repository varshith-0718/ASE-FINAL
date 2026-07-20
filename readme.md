## AI Based FeedBack Analyzer

## Prerequisites
- Node.js & npm
- Python 3.8+
- MongoDB (running locally on default `27017`)

## Setup Instructions

### 1. Node API (Backend)
**Path:** `./api-node`
- **Install:** `npm install`
- **Configure:** Create `.env` with `PORT=4000` and `MONGODB_URI`
- **Run:** `npm run dev`
- **Port:** `4000`

### 2. LLM Service (Python)
**Path:** `./llm-fastapi`
- **Install:** `pip install -r requirements.txt`
- **Run:** `uvicorn app.main:app --reload`
- **Port:** `8000`

### 3. Analyzer UI (Frontend)
**Path:** `./feedback-analyzer-ui`
- **Install:** `npm install`
- **Run:** `npm start`
- **Port:** `3000`

### 4. Live UI (Frontend)
**Path:** `./live-feedback-ui`
- **Install:** `npm install`
- **Run:** `npm run dev`
- **Port:** `5173`
