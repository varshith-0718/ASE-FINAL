# AI-Based Feedback Analyzer

A full-stack application that collects, analyzes, and visualizes user feedback in real time using an LLM-powered sentiment/analysis pipeline. Built as a final project for Advanced Software Engineering coursework, applying microservice architecture and software engineering best practices.

## Architecture

- **`api-node/`** — Node.js backend API (Express), handles feedback storage in MongoDB
- **`llm-fastapi/`** — Python FastAPI service that runs LLM-based feedback analysis
- **`live-feedback-ui/`** — React frontend for real-time feedback submission and visualization
- **`reviews_demo.csv`** — Sample dataset used for demoing the analysis pipeline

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

### 3. Live UI (Frontend)
**Path:** `./live-feedback-ui`
- **Install:** `npm install`
- **Run:** `npm run dev`
- **Port:** `5173`
