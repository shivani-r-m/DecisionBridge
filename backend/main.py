import os
from datetime import datetime, timedelta, timezone
from typing import List, Optional, Dict, Any
from fastapi import FastAPI, Depends, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pydantic import BaseModel
from sqlalchemy.orm import Session
from passlib.context import CryptContext
from jose import JWTError, jwt

from database import Base, engine, get_db, SessionLocal
from models import User, EmployeeProfile, OrganisationalPolicy, ManagerialDecision, AIRecommendation, HumanReview, AuditLog
from ai_engine import run_decision_pipeline

Base.metadata.create_all(bind=engine)

SECRET_KEY = os.getenv("SECRET_KEY", "decisionbridge_dev_secret_key_2026")
ALGORITHM = "HS256"
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")

app = FastAPI(title="DecisionBridge API", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def seed_database():
    db = SessionLocal()
    try:
        if db.query(User).count() == 0:
            manager = User(
                email="manager@decisionbridge.io",
                full_name="Aarav Nair (Engineering Manager)",
                hashed_password=pwd_context.hash("Manager123!"),
                role="manager",
            )
            admin = User(
                email="admin@decisionbridge.io",
                full_name="Meera Krishnan (Org Admin)",
                hashed_password=pwd_context.hash("Admin123!"),
                role="admin",
            )
            db.add_all([manager, admin])

            employees = [
                EmployeeProfile(emp_code="EMP-101", anonymized_label="Profile A (EMP-101)", full_name="Rohan Verma [Synthetic]", department="Platform Engineering", role_title="Senior Backend Engineer", skills=["Python", "FastAPI", "PostgreSQL", "Docker", "System Design"], experience_years=6.5, current_workload_pct=55, performance_score=4.7, documented_achievements="Led API latency reduction by 42%; mentored 2 junior engineers.", is_synthetic=True),
                EmployeeProfile(emp_code="EMP-102", anonymized_label="Profile B (EMP-102)", full_name="Ananya Iyer [Synthetic]", department="Platform Engineering", role_title="Full-Stack Engineer", skills=["React", "TypeScript", "Python", "FastAPI", "Tailwind"], experience_years=4.0, current_workload_pct=88, performance_score=4.8, documented_achievements="Delivered Q3 analytics dashboard ahead of schedule; zero critical bugs.", is_synthetic=True),
                EmployeeProfile(emp_code="EMP-103", anonymized_label="Profile C (EMP-103)", full_name="Kabir Menon [Synthetic]", department="Data & AI", role_title="ML Engineer", skills=["Python", "SQL", "Data Modeling", "Evaluation", "FastAPI"], experience_years=3.5, current_workload_pct=40, performance_score=4.2, documented_achievements="Built automated model drift pipeline; strong cross-team documentation.", is_synthetic=True),
                EmployeeProfile(emp_code="EMP-104", anonymized_label="Profile D (EMP-104)", full_name="Divya Sharma [Synthetic]", department="Product Operations", role_title="Technical Project Lead", skills=["Agile", "Stakeholder Management", "Risk Analysis", "SQL"], experience_years=7.0, current_workload_pct=65, performance_score=4.5, documented_achievements="Resolved cross-departmental release bottleneck in Q2.", is_synthetic=True),
            ]
            db.add_all(employees)

            policies = [
                OrganisationalPolicy(category="task_allocation", title="Sustainable Workload Cap", rule_description="Do not assign high-priority tasks to employees exceeding 85% workload unless explicitly overridden by a manager.", max_workload_threshold=85),
                OrganisationalPolicy(category="recruitment", title="Merit & Blind Screening Policy", rule_description="Candidates must be evaluated solely on verified role skills and experience. Missing credentials must not be penalized as negative evidence.", max_workload_threshold=85),
                OrganisationalPolicy(category="conflict_resolution", title="Non-Punitive Mediation First", rule_description="Workplace friction must first be addressed via structured mediation and role clarity before formal HR escalation.", max_workload_threshold=85),
                OrganisationalPolicy(category="promotion", title="Evidence-Backed Promotion Bar", rule_description="Promotions require sustained performance >= 4.3 and documented cross-team impact over 2 consecutive cycles.", max_workload_threshold=85),
            ]
            db.add_all(policies)
            db.commit()
    finally:
        db.close()

seed_database()

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if not email:
            raise HTTPException(status_code=401, detail="Invalid credentials")
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user

def log_audit(db: Session, user_id: int, action: str, entity_type: str, entity_id: int, details: str = ""):
    db.add(AuditLog(user_id=user_id, action=action, entity_type=entity_type, entity_id=entity_id, details=details))
    db.commit()

class RegisterReq(BaseModel):
    email: str
    full_name: str
    password: str
    role: str = "manager"

class DecisionCreateReq(BaseModel):
    module_type: str
    title: str
    input_payload: Dict[str, Any]

class HumanReviewReq(BaseModel):
    action: str
    final_human_decision: Optional[str] = None
    manager_comments: str = ""
    feedback_tags: List[str] = []
    explanation_helpfulness_rating: int = 4

@app.post("/auth/register")
def register(req: RegisterReq, db: Session = Depends(get_db)):
    if db.query(User).filter(User.email == req.email).first():
        raise HTTPException(status_code=400, detail="Email already registered")
    user = User(email=req.email, full_name=req.full_name, hashed_password=pwd_context.hash(req.password), role=req.role)
    db.add(user)
    db.commit()
    return {"message": "User registered successfully"}

@app.post("/auth/login")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not pwd_context.verify(form_data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Incorrect email or password")
    token = jwt.encode({"sub": user.email, "role": user.role, "exp": datetime.now(timezone.utc) + timedelta(hours=12)}, SECRET_KEY, algorithm=ALGORITHM)
    return {"access_token": token, "token_type": "bearer", "user": {"id": user.id, "email": user.email, "full_name": user.full_name, "role": user.role}}

@app.get("/auth/me")
def me(current_user: User = Depends(get_current_user)):
    return {"id": current_user.id, "email": current_user.email, "full_name": current_user.full_name, "role": current_user.role}

@app.get("/employees")
def list_employees(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(EmployeeProfile).all()

@app.post("/decisions")
def create_decision(req: DecisionCreateReq, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    decision = ManagerialDecision(
        manager_id=current_user.id,
        module_type=req.module_type,
        title=req.title,
        input_payload=req.input_payload,
        status="draft"
    )
    db.add(decision)
    db.commit()
    db.refresh(decision)
    log_audit(db, current_user.id, "CREATE_DECISION", "decision", decision.id, req.title)
    return {"id": decision.id, "title": decision.title, "module_type": decision.module_type, "status": decision.status}

@app.post("/decisions/{decision_id}/analyse")
def analyse_decision(decision_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    decision = db.query(ManagerialDecision).filter(ManagerialDecision.id == decision_id).first()
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found")
    try:
        rec = run_decision_pipeline(db, decision)
        log_audit(db, current_user.id, "AI_ANALYSE", "decision", decision.id, f"Validation passed: {rec.validation_passed}")
        return {"decision_id": decision.id, "status": decision.status, "validation_passed": rec.validation_passed}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/decisions")
def list_decisions(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    decisions = db.query(ManagerialDecision).order_by(ManagerialDecision.created_at.desc()).all()
    results = []
    for d in decisions:
        results.append({
            "id": d.id,
            "title": d.title,
            "module_type": d.module_type,
            "status": d.status,
            "created_at": d.created_at,
            "has_recommendation": d.recommendation is not None,
            "human_action": d.human_review.action if d.human_review else None
        })
    return results

@app.get("/decisions/{decision_id}")
def get_decision_detail(decision_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    decision = db.query(ManagerialDecision).filter(ManagerialDecision.id == decision_id).first()
    if not decision:
        raise HTTPException(status_code=404, detail="Decision not found")
    return {
        "decision": {
            "id": decision.id,
            "title": decision.title,
            "module_type": decision.module_type,
            "status": decision.status,
            "input_payload": decision.input_payload,
            "retrieved_evidence": decision.retrieved_evidence
        },
        "recommendation": decision.recommendation,
        "human_review": decision.human_review
    }

@app.post("/decisions/{decision_id}/review")
def submit_human_review(decision_id: int, req: HumanReviewReq, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    decision = db.query(ManagerialDecision).filter(ManagerialDecision.id == decision_id).first()
    if not decision or not decision.recommendation:
        raise HTTPException(status_code=404, detail="Decision or AI recommendation not found")

    action = req.action.upper()
    if action not in ["ACCEPT", "MODIFY", "REJECT"]:
        raise HTTPException(status_code=400, detail="Action must be ACCEPT, MODIFY, or REJECT")

    if action == "ACCEPT":
        final_text = decision.recommendation.primary_recommendation
        decision.status = "approved"
    elif action == "MODIFY":
        if not req.final_human_decision:
            raise HTTPException(status_code=400, detail="Modified decision text is required when modifying.")
        final_text = req.final_human_decision
        decision.status = "modified_and_approved"
    else:
        final_text = "REJECTED BY MANAGER"
        decision.status = "rejected"

    existing_review = db.query(HumanReview).filter(HumanReview.decision_id == decision.id).first()
    if existing_review:
        db.delete(existing_review)
        db.flush()

    review = HumanReview(
        decision_id=decision.id,
        reviewer_id=current_user.id,
        original_ai_recommendation=decision.recommendation.primary_recommendation,
        action=action,
        final_human_decision=final_text,
        manager_comments=req.manager_comments,
        feedback_tags=req.feedback_tags,
        explanation_helpfulness_rating=req.explanation_helpfulness_rating
    )
    db.add(review)
    db.commit()
    log_audit(db, current_user.id, f"HUMAN_{action}", "decision", decision.id, req.manager_comments)
    return {"status": decision.status}

@app.get("/analytics/overview")
def analytics_overview(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    decisions = db.query(ManagerialDecision).all()
    reviews = db.query(HumanReview).all()

    total = len(decisions)
    accepted = sum(1 for r in reviews if r.action == "ACCEPT")
    modified = sum(1 for r in reviews if r.action == "MODIFY")
    rejected = sum(1 for r in reviews if r.action == "REJECT")
    awaiting = sum(1 for d in decisions if d.status == "awaiting_human_review")

    modules = ["recruitment", "task_allocation", "conflict_resolution", "promotion"]
    by_module = []
    for m in modules:
        m_decs = [d for d in decisions if d.module_type == m]
        by_module.append({
            "module": m.replace("_", " ").title(),
            "total": len(m_decs),
            "accepted": sum(1 for d in m_decs if d.human_review and d.human_review.action == "ACCEPT"),
            "modified": sum(1 for d in m_decs if d.human_review and d.human_review.action == "MODIFY"),
            "rejected": sum(1 for d in m_decs if d.human_review and d.human_review.action == "REJECT"),
        })

    avg_rating = round(sum(r.explanation_helpfulness_rating for r in reviews) / len(reviews), 2) if reviews else 0.0

    return {
        "total_decisions": total,
        "accepted": accepted,
        "modified": modified,
        "rejected": rejected,
        "awaiting_review": awaiting,
        "avg_explanation_rating": avg_rating,
        "by_module": by_module
    }

@app.get("/admin/audit-logs")
def get_audit_logs(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return db.query(AuditLog).order_by(AuditLog.timestamp.desc()).limit(50).all()

@app.get("/admin/policies")
def get_policies(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(OrganisationalPolicy).all()



@app.delete("/decisions/{decision_id}")
def delete_decision(decision_id: int, db: Session = Depends(get_db)):
    try:
        base_obj = getattr(models, "Base", None) or globals().get("Base")
        decision_cls = getattr(models, "ManagerialDecision", None) or globals().get("ManagerialDecision")
        decision = db.query(decision_cls).filter(decision_cls.id == decision_id).first()
        if not decision:
            raise HTTPException(status_code=404, detail="Decision not found")
        if base_obj is not None:
            for tbl in reversed(base_obj.metadata.sorted_tables):
                if tbl.name != decision.__tablename__ and "decision_id" in tbl.c:
                    db.execute(tbl.delete().where(tbl.c.decision_id == decision_id))
        db.delete(decision)
        db.commit()
        return {"status": "deleted", "id": decision_id}
    except HTTPException:
        raise
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail=str(e))
