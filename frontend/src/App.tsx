import React, { useState, useEffect } from 'react';
import axios from 'axios';
import {
  ShieldCheck, BrainCircuit, Users, Briefcase, Scale, Award,
  CheckCircle2, Edit3, XCircle, AlertTriangle, BarChart3,
  Clock, FileText, LogOut, Sparkles, ChevronRight, Lock, Info
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid
} from 'recharts';

const API_BASE = 'http://localhost:8000';

const SAMPLE_SCENARIOS: Record<string, { title: string; description: string; required_skills: string[]; constraints: string }> = {
  task_allocation: {
    title: 'Q4 High-Throughput Payment Webhook Service',
    description: 'Need an engineer to architect and deploy an idempotent payment webhook service in Python/FastAPI within 3 weeks. High reliability required.',
    required_skills: ['Python', 'FastAPI', 'PostgreSQL', 'Docker'],
    constraints: 'Assignee must have at least 25% available bandwidth to avoid burnout.'
  },
  recruitment: {
    title: 'Senior Backend API Engineer Hiring Evaluation',
    description: 'Evaluate internal/external candidate profiles for a Senior Backend role focused on distributed APIs and database optimization.',
    required_skills: ['Python', 'FastAPI', 'PostgreSQL', 'System Design'],
    constraints: 'Evaluate strictly on verified skills and documented impact. Do not penalize missing non-essential credentials.'
  },
  conflict_resolution: {
    title: 'Release Freeze Ownership Dispute (Platform vs. Product Ops)',
    description: 'Engineering (EMP-101) and Product Operations (EMP-104) disagree on hotfix deployment approval authority during sprint freeze, causing a 2-day release delay.',
    required_skills: ['Agile', 'Stakeholder Management', 'System Design'],
    constraints: 'Must remain strictly neutral, avoid fault assignment, and prioritize non-punitive mediation.'
  },
  promotion: {
    title: 'Annual Promotion Review: Staff/Senior Engineering Track',
    description: 'Assess eligible engineers against promotion bar requiring sustained >= 4.3 performance score, cross-team technical leadership, and measurable delivery impact.',
    required_skills: ['Python', 'FastAPI', 'System Design'],
    constraints: 'Highlight missing multi-cycle evidence or alternative interpretations before finalizing.'
  }
};

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('db_token'));
  const [user, setUser] = useState<any>(JSON.parse(localStorage.getItem('db_user') || 'null'));
  const [activeTab, setActiveTab] = useState<'dashboard' | 'create' | 'detail' | 'analytics' | 'admin'>('dashboard');

  const [email, setEmail] = useState('manager@decisionbridge.io');
  const [password, setPassword] = useState('Manager123!');
  const [authError, setAuthError] = useState('');

  const [decisions, setDecisions] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any>(null);
  const [policies, setPolicies] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);

  const [moduleType, setModuleType] = useState('task_allocation');
  const [title, setTitle] = useState(SAMPLE_SCENARIOS.task_allocation.title);
  const [description, setDescription] = useState(SAMPLE_SCENARIOS.task_allocation.description);
  const [skillsInput, setSkillsInput] = useState(SAMPLE_SCENARIOS.task_allocation.required_skills.join(', '));
  const [constraints, setConstraints] = useState(SAMPLE_SCENARIOS.task_allocation.constraints);
  const [isAnalysing, setIsAnalysing] = useState(false);

  const [selectedDetail, setSelectedDetail] = useState<any>(null);
  const [reviewAction, setReviewAction] = useState<'ACCEPT' | 'MODIFY' | 'REJECT'>('ACCEPT');
  const [modifiedText, setModifiedText] = useState('');
  const [managerComments, setManagerComments] = useState('');
  const [helpfulnessRating, setHelpfulnessRating] = useState(5);
  const [selectedFeedbackTags, setSelectedFeedbackTags] = useState<string[]>([]);
  const [submittingReview, setSubmittingReview] = useState(false);

  const api = axios.create({
    baseURL: API_BASE,
    headers: token ? { Authorization: `Bearer ${token}` } : {}
  });

  useEffect(() => {
    if (token) {
      refreshAll();
    }
  }, [token]);

  const refreshAll = async () => {
    try {
      const [decRes, empRes, anaRes, polRes] = await Promise.all([
        api.get('/decisions'),
        api.get('/employees'),
        api.get('/analytics/overview'),
        api.get('/admin/policies')
      ]);
      setDecisions(decRes.data);
      setEmployees(empRes.data);
      setAnalytics(anaRes.data);
      setPolicies(polRes.data);
      if (user?.role === 'admin') {
        const logRes = await api.get('/admin/audit-logs');
        setAuditLogs(logRes.data);
      }
    } catch (err: any) {
      if (err.response?.status === 401) handleLogout();
    }
  };

  const handleLogin = async (e?: React.FormEvent, presetEmail?: string, presetPass?: string) => {
    if (e) e.preventDefault();
    setAuthError('');
    try {
      const formData = new URLSearchParams();
      formData.append('username', presetEmail || email);
      formData.append('password', presetPass || password);
      const res = await axios.post(`${API_BASE}/auth/login`, formData);
      localStorage.setItem('db_token', res.data.access_token);
      localStorage.setItem('db_user', JSON.stringify(res.data.user));
      setToken(res.data.access_token);
      setUser(res.data.user);
    } catch (err: any) {
      setAuthError(err.response?.data?.detail || 'Login failed. Check backend server.');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('db_token');
    localStorage.removeItem('db_user');
    setToken(null);
    setUser(null);
  };

  const handleModuleSwitch = (mod: string) => {
    setModuleType(mod);
    const sample = SAMPLE_SCENARIOS[mod];
    if (sample) {
      setTitle(sample.title);
      setDescription(sample.description);
      setSkillsInput(sample.required_skills.join(', '));
      setConstraints(sample.constraints);
    }
  };

  const handleCreateAndAnalyse = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsAnalysing(true);
    try {
      const payload = {
        description,
        required_skills: skillsInput.split(',').map(s => s.trim()).filter(Boolean),
        constraints
      };
      const createRes = await api.post('/decisions', {
        module_type: moduleType,
        title,
        input_payload: payload
      });
      const newId = createRes.data.id;
      await api.post(`/decisions/${newId}/analyse`);
      await openDecisionDetail(newId);
      await refreshAll();
    } catch (err: any) {
      alert(typeof err.response?.data?.detail === 'string' ? err.response.data.detail : JSON.stringify(err.response?.data || err.message));
    } finally {
      setIsAnalysing(false);
    }
  };

  const openDecisionDetail = async (id: number) => {
    try {
      const res = await api.get(`/decisions/${id}`);
      setSelectedDetail(res.data);
      setModifiedText(res.data.recommendation?.primary_recommendation || '');
      setReviewAction('ACCEPT');
      setManagerComments('');
      setSelectedFeedbackTags([]);
      setActiveTab('detail');
    } catch (err) {
      alert('Could not load decision details.');
    }
  };

  const handleSubmitReview = async () => {
    if (!selectedDetail) return;
    setSubmittingReview(true);
    try {
      await api.post(`/decisions/${selectedDetail.decision.id}/review`, {
        action: reviewAction,
        final_human_decision: reviewAction === 'MODIFY' ? modifiedText : undefined,
        manager_comments: managerComments,
        feedback_tags: selectedFeedbackTags,
        explanation_helpfulness_rating: helpfulnessRating
      });
      await openDecisionDetail(selectedDetail.decision.id);
      await refreshAll();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to record decision.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const toggleFeedbackTag = (tag: string) => {
    setSelectedFeedbackTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-8">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2.5 bg-indigo-600 rounded-xl text-white">
              <BrainCircuit className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">DecisionBridge</h1>
              <p className="text-xs font-medium text-indigo-600">Explainable Human-in-the-Loop DSS</p>
            </div>
          </div>
          <p className="text-sm text-slate-500 mb-6 border-b pb-4">
            <strong>AI recommends. AI explains. Humans evaluate. Humans decide.</strong>
          </p>

          {authError && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 uppercase mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                required
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg text-sm transition"
            >
              Sign In
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-slate-100">
            <p className="text-xs text-slate-500 mb-2 font-medium">One-Click Synthetic Role Demo:</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => { setEmail('manager@decisionbridge.io'); setPassword(''); }}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
              >
                Login as Manager
              </button>
              <button
                onClick={() => { setEmail('admin@decisionbridge.io'); setPassword(''); }}
                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg transition"
              >
                Login as Admin
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="w-64 bg-slate-900 text-slate-200 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-6 border-b border-slate-800 flex items-center gap-3">
            <BrainCircuit className="w-7 h-7 text-indigo-400" />
            <div>
              <div className="font-bold text-white text-lg leading-tight">DecisionBridge</div>
              <div className="text-[11px] text-slate-400">Calibrated AI Governance</div>
            </div>
          </div>

          <nav className="p-4 space-y-1.5">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                activeTab === 'dashboard' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'
              }`}
            >
              <FileText className="w-4 h-4" /> Dashboard & History
            </button>
            <button
              onClick={() => setActiveTab('create')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                activeTab === 'create' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'
              }`}
            >
              <Sparkles className="w-4 h-4" /> New Decision Case
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                activeTab === 'analytics' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'
              }`}
            >
              <BarChart3 className="w-4 h-4" /> Trust & Analytics
            </button>
            <button
              onClick={() => setActiveTab('admin')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                activeTab === 'admin' ? 'bg-indigo-600 text-white' : 'hover:bg-slate-800'
              }`}
            >
              <ShieldCheck className="w-4 h-4" /> Policies & Audit Log
            </button>
          </nav>
        </div>

        <div className="p-4 border-t border-slate-800">
          <div className="text-xs font-semibold text-white truncate">{user?.full_name}</div>
          <div className="text-[11px] text-indigo-400 uppercase font-bold mb-3">{user?.role}</div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 bg-slate-800 hover:bg-slate-700 rounded-lg text-xs font-medium text-slate-300"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 p-8 overflow-y-auto max-w-7xl mx-auto">
        <div className="mb-6 bg-indigo-50 border border-indigo-100 rounded-xl px-4 py-2.5 flex items-center justify-between text-xs text-indigo-900">
          <span className="font-semibold">
            Human-Authority Principle: AI recommends & explains; Managers retain sole decision authority.
          </span>
          <span className="px-2 py-0.5 bg-indigo-100 rounded font-medium">Synthetic Org Dataset Active</span>
        </div>

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-bold text-slate-900">Managerial Decision Workspace</h2>
                <p className="text-sm text-slate-500">Review pending AI recommendations or initiate a new decision analysis.</p>
              </div>
              <button
                onClick={() => setActiveTab('create')}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" /> Create Decision Case
              </button>
            </div>

            {analytics && (
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-semibold text-slate-500 uppercase">Total Cases</div>
                  <div className="text-3xl font-bold text-slate-900 mt-1">{analytics.total_decisions}</div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-semibold text-amber-600 uppercase">Awaiting Human Review</div>
                  <div className="text-3xl font-bold text-amber-600 mt-1">{analytics.awaiting_review}</div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-semibold text-emerald-600 uppercase">Accepted / Modified</div>
                  <div className="text-3xl font-bold text-emerald-600 mt-1">
                    {analytics.accepted} / {analytics.modified}
                  </div>
                </div>
                <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="text-xs font-semibold text-rose-600 uppercase">Rejected by Human</div>
                  <div className="text-3xl font-bold text-rose-600 mt-1">{analytics.rejected}</div>
                </div>
              </div>
            )}

            <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 font-semibold text-slate-800">
                Decision History & Audit Queue
              </div>
              {decisions.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-500">
                  No decision cases yet. Click <strong>Create Decision Case</strong> to run your first AI-supported analysis.
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 text-xs font-semibold text-slate-500 uppercase border-b border-slate-200">
                      <th className="py-3 px-6">Case Title</th>
                      <th className="py-3 px-6">Module</th>
                      <th className="py-3 px-6">Status</th>
                      <th className="py-3 px-6">Human Action</th>
                      <th className="py-3 px-6 text-right">Inspect</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {decisions.map(d => (
                      <tr key={d.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-6 font-medium text-slate-900">{d.title}</td>
                        <td className="py-3.5 px-6 capitalize text-slate-600">{d.module_type.replace('_', ' ')}</td>
                        <td className="py-3.5 px-6">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                            d.status === 'awaiting_human_review' ? 'bg-amber-100 text-amber-800' :
                            d.status === 'approved' ? 'bg-emerald-100 text-emerald-800' :
                            d.status === 'modified_and_approved' ? 'bg-blue-100 text-blue-800' :
                            'bg-rose-100 text-rose-800'
                          }`}>
                            {d.status.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-6 font-semibold text-slate-700">{d.human_action || 'Pending'}</td>
                        <td className="py-3.5 px-6 text-right">
                          <button
                            onClick={() => openDecisionDetail(d.id)}
                            className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 font-semibold text-xs"
                          >
                            Review <ChevronRight className="w-4 h-4" />
                          </button> <button onClick={async (e) => { e.stopPropagation(); if (!window.confirm(`Delete "${d.title}"?`)) return; await fetch(`http://127.0.0.1:8000/decisions/${d.id}`, { method: "DELETE" }); setDecisions((prev) => prev.filter((item) => item.id !== d.id)); }} className="ml-3 text-xs font-semibold text-rose-600 hover:text-rose-800">Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}

        {activeTab === 'create' && (
          <div className="max-w-3xl mx-auto space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Create Managerial Decision Case</h2>
              <p className="text-sm text-slate-500">Select a managerial module and supply context for structured AI evaluation.</p>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { id: 'task_allocation', label: 'Task Allocation', icon: Briefcase },
                { id: 'recruitment', label: 'Recruitment', icon: Users },
                { id: 'conflict_resolution', label: 'Conflict Resolution', icon: Scale },
                { id: 'promotion', label: 'Promotion Review', icon: Award },
              ].map(m => {
                const Icon = m.icon;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => handleModuleSwitch(m.id)}
                    className={`p-3.5 rounded-xl border text-left transition ${
                      moduleType === m.id
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <Icon className="w-5 h-5 mb-1.5" />
                    <div className="text-xs font-bold">{m.label}</div>
                  </button>
                );
              })}
            </div>

            <form onSubmit={handleCreateAndAnalyse} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Decision Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Problem Context & Objectives
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Required Skills / Evaluation Criteria (comma-separated)
                </label>
                <input
                  type="text"
                  value={skillsInput}
                  onChange={e => setSkillsInput(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Organisational Constraints & Guardrails
                </label>
                <input
                  type="text"
                  value={constraints}
                  onChange={e => setConstraints(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="pt-2 flex items-center justify-between">
                <span className="text-xs text-slate-500">
                  Evaluates against {employees.length} synthetic organisational profiles & active policies.
                </span>
                <button
                  type="submit"
                  disabled={isAnalysing}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white text-sm font-semibold rounded-lg shadow-sm flex items-center gap-2"
                >
                  <BrainCircuit className="w-4 h-4" />
                  {isAnalysing ? 'Running 5-Stage AI Pipeline...' : 'Generate Explainable Recommendation'}
                </button>
              </div>
            </form>
          </div>
        )}

        {activeTab === 'detail' && selectedDetail && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                  {selectedDetail.decision.module_type.replace('_', ' ')} • Case #{selectedDetail.decision.id}
                </span>
                <h2 className="text-2xl font-bold text-slate-900">{selectedDetail.decision.title}</h2>
              </div>
              <button
                onClick={() => setActiveTab('dashboard')}
                className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline"
              >
                &larr; Back to All Decisions
              </button>
            </div>

                        {!selectedDetail.recommendation && (
              <div className="bg-white p-8 rounded-xl border border-slate-200 text-center space-y-4">
                <p className="text-sm text-slate-600">This decision case is still in <strong>draft</strong> status and does not have an AI recommendation yet.</p>
                <button
                  onClick={async () => {
                    setIsAnalysing(true);
                    try {
                      await api.post(`/decisions/${selectedDetail.decision.id}/analyse`);
                      await openDecisionDetail(selectedDetail.decision.id);
                      await refreshAll();
                    } catch (err: any) {
                      alert(typeof err.response?.data?.detail === 'string' ? err.response.data.detail : JSON.stringify(err.response?.data || err.message));
                    } finally {
                      setIsAnalysing(false);
                    }
                  }}
                  disabled={isAnalysing}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg"
                >
                  {isAnalysing ? 'Running 5-Stage AI Pipeline...' : 'Run AI Analysis Now'}
                </button>
              </div>
            )}
            {selectedDetail.recommendation && (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-5">
                  {!selectedDetail.recommendation.validation_passed && (
                    <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl flex gap-3 text-amber-900">
                      <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                      <div className="text-xs space-y-1">
                        <div className="font-bold text-sm">Stage 5 Validation Alert — Elevated Scrutiny Required</div>
                        {selectedDetail.recommendation.validation_flags.map((f: string, idx: number) => (
                          <div key={idx}>• {f}</div>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase text-indigo-600">AI Primary Recommendation</span>
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${
                        selectedDetail.recommendation.uncertainty_level === 'Low' ? 'bg-emerald-100 text-emerald-800' :
                        selectedDetail.recommendation.uncertainty_level === 'Medium' ? 'bg-amber-100 text-amber-800' :
                        'bg-rose-100 text-rose-800'
                      }`}>
                        Uncertainty: {selectedDetail.recommendation.uncertainty_level}
                      </span>
                    </div>
                    <p className="text-lg font-bold text-slate-900 leading-snug">
                      {selectedDetail.recommendation.primary_recommendation}
                    </p>
                    <p className="text-sm text-slate-600 bg-slate-50 p-3.5 rounded-lg border border-slate-100">
                      <strong>Summary:</strong> {selectedDetail.recommendation.summary}
                    </p>
                    <div>
                      <h4 className="text-xs font-bold uppercase text-slate-700 mb-1">Why This Recommendation?</h4>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {selectedDetail.recommendation.why_explanation}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                      <h4 className="text-xs font-bold uppercase text-slate-700 mb-3">Factor Contribution Analysis</h4>
                      <div className="space-y-3">
                        {selectedDetail.recommendation.factor_contributions.map((fc: any, idx: number) => (
                          <div key={idx} className="border-b border-slate-100 pb-2 last:border-0">
                            <div className="flex justify-between text-xs font-bold text-slate-800">
                              <span>{fc.factor_name}</span>
                              <span className="text-indigo-600">{fc.score_or_impact}</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">{fc.rationale}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                      <h4 className="text-xs font-bold uppercase text-slate-700 mb-3">Grounded Supporting Evidence</h4>
                      <ul className="space-y-2 text-xs text-slate-700">
                        {selectedDetail.recommendation.supporting_evidence.map((ev: string, idx: number) => (
                          <li key={idx} className="flex gap-2">
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                            <span>{ev}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm space-y-3">
                    <h4 className="text-xs font-bold uppercase text-slate-700 flex items-center gap-1.5">
                      <Info className="w-4 h-4 text-indigo-600" /> Calibrated Uncertainty, Limitations & Risks
                    </h4>
                    <div className="text-xs text-slate-700 space-y-2">
                      <p><strong>Uncertainty Basis:</strong> {selectedDetail.recommendation.uncertainty_reason}</p>
                      <p><strong>System Limitations:</strong> {selectedDetail.recommendation.limitations}</p>
                      <div>
                        <strong>Potential Risks if Adopted:</strong>
                        <ul className="list-disc pl-5 mt-1 space-y-1 text-rose-700">
                          {selectedDetail.recommendation.risks.map((r: string, idx: number) => (
                            <li key={idx}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                    <h4 className="text-xs font-bold uppercase text-slate-700 mb-3">Alternative Options & Trade-Offs</h4>
                    <div className="space-y-3">
                      {selectedDetail.recommendation.alternatives.map((alt: any, idx: number) => (
                        <div key={idx} className="p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
                          <div className="font-bold text-slate-900">{alt.option_title}</div>
                          <div className="text-emerald-700 mt-1"><strong>Pros:</strong> {alt.pros}</div>
                          <div className="text-amber-700 mt-0.5"><strong>Trade-offs:</strong> {alt.cons_and_tradeoffs}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="bg-white p-5 rounded-xl border border-indigo-200 shadow-sm">
                    <h4 className="text-xs font-bold uppercase text-indigo-700 mb-2">
                      Mandatory Human Verification Checklist
                    </h4>
                    <ul className="space-y-2 text-xs text-slate-700">
                      {selectedDetail.recommendation.human_review_considerations.map((item: string, idx: number) => (
                        <li key={idx} className="flex gap-2">
                          <span className="font-bold text-indigo-600">{idx + 1}.</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white p-6 rounded-xl border-2 border-slate-900 shadow-md space-y-4">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-slate-900" />
                      <h3 className="font-bold text-slate-900 text-base">Managerial Decision Authority</h3>
                    </div>

                    {selectedDetail.human_review ? (
                      <div className="p-4 bg-slate-50 rounded-lg border border-slate-200 space-y-2 text-xs">
                        <div className="font-bold text-emerald-700 uppercase">
                          Decision Recorded: {selectedDetail.human_review.action}
                        </div>
                        <p><strong>Final Approved Decision:</strong> {selectedDetail.human_review.final_human_decision}</p>
                        <p className="text-slate-500"><strong>Original AI Output Preserved:</strong> {selectedDetail.human_review.original_ai_recommendation}</p>
                        {selectedDetail.human_review.manager_comments && (
                          <p><strong>Manager Reasoning:</strong> {selectedDetail.human_review.manager_comments}</p>
                        )}
                      </div>
                    ) : (
                      <>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => setReviewAction('ACCEPT')}
                            className={`py-2 px-2 rounded-lg text-xs font-bold border flex flex-col items-center gap-1 ${
                              reviewAction === 'ACCEPT' ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-white text-slate-700'
                            }`}
                          >
                            <CheckCircle2 className="w-4 h-4" /> Accept
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewAction('MODIFY')}
                            className={`py-2 px-2 rounded-lg text-xs font-bold border flex flex-col items-center gap-1 ${
                              reviewAction === 'MODIFY' ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-700'
                            }`}
                          >
                            <Edit3 className="w-4 h-4" /> Modify
                          </button>
                          <button
                            type="button"
                            onClick={() => setReviewAction('REJECT')}
                            className={`py-2 px-2 rounded-lg text-xs font-bold border flex flex-col items-center gap-1 ${
                              reviewAction === 'REJECT' ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-700'
                            }`}
                          >
                            <XCircle className="w-4 h-4" /> Reject
                          </button>
                        </div>

                        {reviewAction === 'MODIFY' && (
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
                              Modified Managerial Decision (Original AI output remains preserved):
                            </label>
                            <textarea
                              rows={3}
                              value={modifiedText}
                              onChange={e => setModifiedText(e.target.value)}
                              className="w-full p-2.5 border border-blue-300 rounded-lg text-xs"
                            />
                          </div>
                        )}

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Manager Comments & Rationale
                          </label>
                          <textarea
                            rows={2}
                            placeholder="Document context or reasoning behind your decision..."
                            value={managerComments}
                            onChange={e => setManagerComments(e.target.value)}
                            className="w-full p-2.5 border border-slate-300 rounded-lg text-xs"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Explanation Evaluation Feedback
                          </label>
                          <div className="flex flex-wrap gap-1.5">
                            {['Useful', 'Clear explanation', 'Lacked context', 'Alternative better', 'Overlooked factor'].map(tag => (
                              <button
                                key={tag}
                                type="button"
                                onClick={() => toggleFeedbackTag(tag)}
                                className={`px-2 py-1 rounded text-[11px] font-medium border ${
                                  selectedFeedbackTags.includes(tag)
                                    ? 'bg-indigo-100 border-indigo-400 text-indigo-800'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                              >
                                {tag}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div>
                          <label className="block text-xs font-bold text-slate-700 mb-1">
                            Explanation Clarity & Usefulness (1–5): {helpfulnessRating}/5
                          </label>
                          <input
                            type="range"
                            min={1}
                            max={5}
                            value={helpfulnessRating}
                            onChange={e => setHelpfulnessRating(Number(e.target.value))}
                            className="w-full"
                          />
                        </div>

                        <button
                          type="button"
                          onClick={handleSubmitReview}
                          disabled={submittingReview}
                          className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition"
                        >
                          {submittingReview ? 'Recording Decision...' : `Confirm & Record ${reviewAction}`}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'analytics' && analytics && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Human-AI Collaboration & Trust Calibration Analytics</h2>
              <p className="text-sm text-slate-500">
                Tracks acceptance, modification, and rejection patterns across managerial functions without conflating blind acceptance with calibrated trust.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-bold text-slate-500 uppercase">Avg Explanation Helpfulness</div>
                <div className="text-3xl font-bold text-indigo-600 mt-1">{analytics.avg_explanation_rating} / 5.0</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-bold text-slate-500 uppercase">Human Override / Modification Rate</div>
                <div className="text-3xl font-bold text-blue-600 mt-1">
                  {analytics.accepted + analytics.modified + analytics.rejected > 0
                    ? Math.round(((analytics.modified + analytics.rejected) / (analytics.accepted + analytics.modified + analytics.rejected)) * 100)
                    : 0}%
                </div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-bold text-slate-500 uppercase">Direct Acceptance Rate</div>
                <div className="text-3xl font-bold text-emerald-600 mt-1">
                  {analytics.accepted + analytics.modified + analytics.rejected > 0
                    ? Math.round((analytics.accepted / (analytics.accepted + analytics.modified + analytics.rejected)) * 100)
                    : 0}%
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
              <h3 className="text-sm font-bold text-slate-800 mb-4">Human Decisions by Managerial Function</h3>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.by_module}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="module" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend />
                    <Bar dataKey="accepted" name="Accepted" fill="#10b981" />
                    <Bar dataKey="modified" name="Modified" fill="#3b82f6" />
                    <Bar dataKey="rejected" name="Rejected" fill="#f43f5e" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'admin' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Organisational Governance & Synthetic Profiles</h2>
              <p className="text-sm text-slate-500">Active decision constraints enforced by Stage 5 validation and synthetic employee records.</p>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-3.5 bg-slate-50 border-b font-bold text-xs uppercase text-slate-700">
                Active Organisational Decision Policies
              </div>
              <div className="divide-y divide-slate-100">
                {policies.map(p => (
                  <div key={p.id} className="p-4 flex justify-between items-start text-sm">
                    <div>
                      <span className="text-xs font-bold uppercase text-indigo-600">{p.category}</span>
                      <div className="font-bold text-slate-900">{p.title}</div>
                      <div className="text-slate-600 text-xs mt-0.5">{p.rule_description}</div>
                    </div>
                    <span className="px-2.5 py-1 bg-slate-100 rounded text-xs font-semibold">
                      Max Workload: {p.max_workload_threshold}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-3.5 bg-slate-50 border-b font-bold text-xs uppercase text-slate-700">
                Synthetic Demonstration Employee Dataset
              </div>
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b bg-slate-50 text-slate-500 uppercase">
                    <th className="py-2.5 px-4">Code</th>
                    <th className="py-2.5 px-4">Role</th>
                    <th className="py-2.5 px-4">Skills</th>
                    <th className="py-2.5 px-4">Workload</th>
                    <th className="py-2.5 px-4">Perf. Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {employees.map(emp => (
                    <tr key={emp.id}>
                      <td className="py-2.5 px-4 font-bold">{emp.emp_code}</td>
                      <td className="py-2.5 px-4">{emp.role_title}</td>
                      <td className="py-2.5 px-4">{emp.skills.join(', ')}</td>
                      <td className="py-2.5 px-4 font-semibold">{emp.current_workload_pct}%</td>
                      <td className="py-2.5 px-4">{emp.performance_score} / 5.0</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {user?.role === 'admin' && (
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
                <div className="px-6 py-3.5 bg-slate-50 border-b font-bold text-xs uppercase text-slate-700 flex items-center gap-2">
                  <Clock className="w-4 h-4" /> System Audit Logs (Admin Only)
                </div>
                <div className="divide-y text-xs max-h-64 overflow-y-auto">
                  {auditLogs.map(log => (
                    <div key={log.id} className="px-6 py-2.5 flex justify-between">
                      <span><strong>[{log.action}]</strong> {log.details}</span>
                      <span className="text-slate-400">{new Date(log.timestamp).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}





