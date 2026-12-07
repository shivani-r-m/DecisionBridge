# DecisionBridge — Explainable Human-in-the-Loop Managerial Decision Support Platform

Motto: AI recommends. AI explains. Humans evaluate. Humans decide.

## Setup Instructions

### 1. Backend (FastAPI + Gemini)
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
# Add GEMINI_API_KEY to backend/.env
uvicorn main:app --reload --port 8000

### 2. Frontend (React + TypeScript + Tailwind + Recharts)
cd frontend
npm install
npm run dev

## Synthetic Demo Accounts
- Manager: manager@decisionbridge.io / Manager123!
- Admin: admin@decisionbridge.io / Admin123!
