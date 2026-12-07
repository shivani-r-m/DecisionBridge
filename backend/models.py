from datetime import datetime, timezone
from sqlalchemy import Column, Integer, String, Text, Boolean, Float, DateTime, ForeignKey, JSON
from sqlalchemy.orm import relationship
from database import Base

def utcnow():
    return datetime.now(timezone.utc)

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="manager")
    created_at = Column(DateTime, default=utcnow)

class EmployeeProfile(Base):
    __tablename__ = "employee_profiles"
    id = Column(Integer, primary_key=True, index=True)
    emp_code = Column(String, unique=True, index=True, nullable=False)
    anonymized_label = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    department = Column(String, nullable=False)
    role_title = Column(String, nullable=False)
    skills = Column(JSON, default=list)
    experience_years = Column(Float, default=0.0)
    current_workload_pct = Column(Integer, default=50)
    performance_score = Column(Float, default=4.0)
    documented_achievements = Column(Text, default="")
    is_synthetic = Column(Boolean, default=True)

class OrganisationalPolicy(Base):
    __tablename__ = "organisational_policies"
    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, index=True)
    title = Column(String, nullable=False)
    rule_description = Column(Text, nullable=False)
    max_workload_threshold = Column(Integer, default=85)

class ManagerialDecision(Base):
    __tablename__ = "managerial_decisions"
    id = Column(Integer, primary_key=True, index=True)
    manager_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    module_type = Column(String, index=True, nullable=False)
    title = Column(String, nullable=False)
    input_payload = Column(JSON, nullable=False)
    retrieved_evidence = Column(JSON, default=list)
    status = Column(String, default="draft")
    created_at = Column(DateTime, default=utcnow)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    recommendation = relationship("AIRecommendation", back_populates="decision", uselist=False)
    human_review = relationship("HumanReview", back_populates="decision", uselist=False)

class AIRecommendation(Base):
    __tablename__ = "ai_recommendations"
    id = Column(Integer, primary_key=True, index=True)
    decision_id = Column(Integer, ForeignKey("managerial_decisions.id"), unique=True)
    primary_recommendation = Column(Text, nullable=False)
    summary = Column(Text, nullable=False)
    why_explanation = Column(Text, nullable=False)
    supporting_evidence = Column(JSON, default=list)
    factor_contributions = Column(JSON, default=list)
    uncertainty_level = Column(String, default="Medium")
    uncertainty_reason = Column(Text, nullable=False)
    limitations = Column(Text, nullable=False)
    risks = Column(JSON, default=list)
    alternatives = Column(JSON, default=list)
    human_review_considerations = Column(JSON, default=list)
    validation_passed = Column(Boolean, default=True)
    validation_flags = Column(JSON, default=list)
    created_at = Column(DateTime, default=utcnow)

    decision = relationship("ManagerialDecision", back_populates="recommendation")

class HumanReview(Base):
    __tablename__ = "human_reviews"
    id = Column(Integer, primary_key=True, index=True)
    decision_id = Column(Integer, ForeignKey("managerial_decisions.id"), unique=True)
    reviewer_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    original_ai_recommendation = Column(Text, nullable=False)
    action = Column(String, nullable=False)
    final_human_decision = Column(Text, nullable=False)
    manager_comments = Column(Text, default="")
    feedback_tags = Column(JSON, default=list)
    explanation_helpfulness_rating = Column(Integer, default=4)
    created_at = Column(DateTime, default=utcnow)

    decision = relationship("ManagerialDecision", back_populates="human_review")

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    action = Column(String, nullable=False)
    entity_type = Column(String, nullable=False)
    entity_id = Column(Integer, nullable=True)
    details = Column(Text, default="")
    timestamp = Column(DateTime, default=utcnow)