"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  CheckCheck,
  KeyRound,
  Loader2,
  Plus,
  Settings2,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { evaluateResume } from "@/lib/scoring/scoreEngine";
import {
  generateGroundedBullets,
  optimizeSummaryForJd,
  rewriteBulletGrounded,
} from "@/lib/ai/bulletGenerator";

type AiProvider = "auto" | "gemini" | "groq" | "openai" | "ollama";

interface BulletOptItem {
  key: string;
  expId: string;
  bulletIndex: number;
  role: string;
  company: string;
  original: string;
  proposed: string;
  reasons: string[];
}

export function AiOptimizerView() {
  const {
    resume,
    updateField,
    updateExperience,
    appendBulletToFirstExperience,
    addKeywordToSkills,
    setWorkspaceTab,
  } = useResumeStore();

  const report = useMemo(() => evaluateResume(resume), [resume]);
  const [appliedKeys, setAppliedKeys] = useState<Record<string, boolean>>({});
  const [loadingAi, setLoadingAi] = useState(false);
  const [aiStatus, setAiStatus] = useState<string | null>(null);
  const [liveSummary, setLiveSummary] = useState<string | null>(null);
  const [liveBullets, setLiveBullets] = useState<
    Record<string, { optimized: string; reason: string }>
  >({});

  // In-app AI Provider Settings (persisted in localStorage — no server restart needed)
  const [showSettings, setShowSettings] = useState(false);
  const [provider, setProvider] = useState<AiProvider>("auto");
  const [apiKey, setApiKey] = useState("");
  const [ollamaModel, setOllamaModel] = useState("llama3.2");
  const [testingKey, setTestingKey] = useState(false);
  const [keyTestResult, setKeyTestResult] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("reziflow-ai-settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.provider) setProvider(parsed.provider);
        if (parsed.apiKey) setApiKey(parsed.apiKey);
        if (parsed.ollamaModel) setOllamaModel(parsed.ollamaModel);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const saveSettings = (nextProvider: AiProvider, nextKey: string, nextModel: string) => {
    setProvider(nextProvider);
    setApiKey(nextKey);
    setOllamaModel(nextModel);
    setKeyTestResult(null);
    try {
      localStorage.setItem(
        "reziflow-ai-settings",
        JSON.stringify({ provider: nextProvider, apiKey: nextKey, ollamaModel: nextModel })
      );
    } catch {
      // ignore storage errors
    }
  };

  const handleTestKey = async () => {
    setTestingKey(true);
    setKeyTestResult(null);
    try {
      const res = await fetch("/api/optimize-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          testOnly: true,
          provider,
          apiKey: apiKey.trim() || undefined,
          ollamaModel: ollamaModel.trim() || "llama3.2",
        }),
      });
      const data = await res.json();
      setKeyTestResult({
        ok: Boolean(data.ok),
        text: data.ok ? data.message : data.error || "Key validation failed.",
      });
    } catch (err) {
      setKeyTestResult({
        ok: false,
        text: err instanceof Error ? err.message : "Network error testing key.",
      });
    } finally {
      setTestingKey(false);
    }
  };

  const proposedSummary = useMemo(
    () => liveSummary ?? optimizeSummaryForJd(resume, report.keywordAnalysis.missing),
    [liveSummary, resume, report.keywordAnalysis.missing]
  );

  const bulletCandidates: BulletOptItem[] = useMemo(() => {
    const missing = report.keywordAnalysis.missing;
    let kwIdx = 0;

    return resume.experience.flatMap((exp) =>
      exp.bullets.map((bullet, idx) => {
        const key = `${exp.id}-${idx}`;
        const live = liveBullets[key];

        if (live) {
          return {
            key,
            expId: exp.id,
            bulletIndex: idx,
            role: exp.role,
            company: exp.company,
            original: bullet,
            proposed: live.optimized,
            reasons: [live.reason],
          };
        }

        const needsMetric = !/(\d+%|\$[\d,]+|\d+\+|\b\d+(ms|s|x|k|m)\b)/i.test(bullet);
        const hasWeakOpener = /^(helped|worked on|responsible for|assisted|handled|did)\b/i.test(
          bullet.trim()
        );
        const hasPronoun = /\b(i|me|my|we|our)\b/i.test(bullet);
        const targetKeyword = missing[kwIdx];
        if (targetKeyword) kwIdx += 1;

        const proposed = rewriteBulletGrounded({
          original: bullet,
          targetKeyword: needsMetric || hasWeakOpener ? targetKeyword : undefined,
        });

        return {
          key,
          expId: exp.id,
          bulletIndex: idx,
          role: exp.role,
          company: exp.company,
          original: bullet,
          proposed,
          reasons: [
            ...(hasWeakOpener ? ["Weak action verb"] : []),
            ...(hasPronoun ? ["Personal pronoun"] : []),
            ...(needsMetric ? ["Needs measurable metric"] : []),
            ...(targetKeyword ? [`Weave "${targetKeyword}"`] : []),
          ],
        };
      })
    );
  }, [resume.experience, report.keywordAnalysis.missing, liveBullets]);

  const handleRunLiveAi = async () => {
    setLoadingAi(true);
    setAiStatus(null);
    try {
      const res = await fetch("/api/optimize-resume", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          resume,
          missingKeywords: report.keywordAnalysis.missing,
          provider,
          apiKey: apiKey.trim() || undefined,
          ollamaModel: ollamaModel.trim() || "llama3.2",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Optimization request failed.");
      }

      if (data.optimizedSummary) {
        setLiveSummary(data.optimizedSummary);
      }

      if (Array.isArray(data.bulletOptimizations)) {
        const nextMap: Record<string, { optimized: string; reason: string }> = {};
        for (const item of data.bulletOptimizations) {
          nextMap[`${item.expId}-${item.bulletIndex}`] = {
            optimized: item.optimized,
            reason: item.reason,
          };
        }
        setLiveBullets(nextMap);
      }

      setAppliedKeys({});
      if (data.source === "builtin") {
        setAiStatus(
          `Optimized with Built-in Grounded ATS Engine. (${data.note || "Add a working AIza / gsk_ / sk- key in AI Settings for live LLM rewrites."})`
        );
      } else {
        setAiStatus(
          `Live ${String(data.source).toUpperCase()} optimization ready — review and click "Save All to Resume".`
        );
      }
    } catch (err) {
      setAiStatus(err instanceof Error ? err.message : "Failed to run AI optimization.");
    } finally {
      setLoadingAi(false);
    }
  };

  const handleApplyBullet = (
    expId: string,
    bulletIndex: number,
    newText: string,
    key: string
  ) => {
    const exp = resume.experience.find((e) => e.id === expId);
    if (!exp) return;
    const next = [...exp.bullets];
    next[bulletIndex] = newText;
    updateExperience(expId, { bullets: next });
    setAppliedKeys((prev) => ({ ...prev, [key]: true }));
  };

  const handleSaveAllToResume = () => {
    updateField("summary", proposedSummary);
    const nextApplied: Record<string, boolean> = { summary: true };

    for (const exp of resume.experience) {
      const updatedBullets = exp.bullets.map((orig, idx) => {
        const key = `${exp.id}-${idx}`;
        const candidate = bulletCandidates.find((c) => c.key === key);
        nextApplied[key] = true;
        return candidate ? candidate.proposed : orig;
      });
      updateExperience(exp.id, { bullets: updatedBullets });
    }

    setAppliedKeys(nextApplied);
    setAiStatus("All optimizations saved to your active resume (persisted locally).");
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">AI Resume Optimizer</h2>
          <p className="text-xs text-slate-500">
            Works with Gemini (`AIza...`), Groq (`gsk_...`), OpenAI (`sk-...`), Local Ollama, or
            the Built-in Grounded ATS Engine.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200">
            Score: {report.totalScore}/100 · Keyword Match: {report.keywordAnalysis.matchRate}%
          </span>
          <button
            type="button"
            onClick={() => setShowSettings((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Settings2 className="h-3.5 w-3.5" />
            AI Settings
          </button>
          <button
            type="button"
            onClick={handleRunLiveAi}
            disabled={loadingAi}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {loadingAi ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {loadingAi ? "Optimizing..." : "Run AI Optimization"}
          </button>
          <button
            type="button"
            onClick={handleSaveAllToResume}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            <CheckCheck className="h-3.5 w-3.5" />
            Save All to Resume
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceTab("studio")}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Studio Preview
          </button>
        </div>
      </div>

      {/* Collapsible In-App AI Provider Settings */}
      {showSettings && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
            <KeyRound className="h-4 w-4 text-teal-600" />
            <span>AI Provider Configuration (Saved in Browser — No Server Restart Needed)</span>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="text-[11px] font-semibold uppercase text-slate-500">Provider</span>
              <select
                value={provider}
                onChange={(e) => saveSettings(e.target.value as AiProvider, apiKey, ollamaModel)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium"
              >
                <option value="auto">Auto-Detect (Key / Built-in)</option>
                <option value="gemini">Google Gemini (AIza...)</option>
                <option value="groq">Groq Free Tier (gsk_...)</option>
                <option value="openai">OpenAI (sk-...)</option>
                <option value="ollama">Local Ollama (Free Offline)</option>
              </select>
            </label>

            {provider === "ollama" ? (
              <label className="block sm:col-span-2">
                <span className="text-[11px] font-semibold uppercase text-slate-500">
                  Ollama Model (http://localhost:11434)
                </span>
                <input
                  type="text"
                  value={ollamaModel}
                  onChange={(e) => saveSettings(provider, apiKey, e.target.value)}
                  placeholder="llama3.2"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                />
              </label>
            ) : (
              <label className="block sm:col-span-2">
                <span className="text-[11px] font-semibold uppercase text-slate-500">
                  API Key (optional — overrides .env.local)
                </span>
                <div className="mt-1 flex gap-2">
                  <input
                    type="password"
                    value={apiKey}
                    onChange={(e) => saveSettings(provider, e.target.value, ollamaModel)}
                    placeholder="Paste AIza... (Gemini), gsk_... (Groq), or sk-... (OpenAI)"
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={handleTestKey}
                    disabled={testingKey}
                    className="shrink-0 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {testingKey ? "Testing..." : "Test Key"}
                  </button>
                </div>
              </label>
            )}
          </div>
          {keyTestResult && (
            <div
              className={`rounded-lg border px-3 py-2 text-xs font-medium ${
                keyTestResult.ok
                  ? "border-teal-200 bg-teal-50 text-teal-900"
                  : "border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {keyTestResult.text}
            </div>
          )}
        </div>
      )}

      {aiStatus && (
        <div className="rounded-lg border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs font-medium text-teal-900">
          {aiStatus}
        </div>
      )}

      {/* Target JD Panel */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:grid-cols-12">
        <div className="space-y-2 lg:col-span-7">
          <label className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Target Role Title
          </label>
          <input
            type="text"
            value={resume.targetJobTitle}
            onChange={(e) => updateField("targetJobTitle", e.target.value)}
            placeholder="e.g., Senior Software Engineer, Frontend Platform"
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <label className="block pt-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Target Job Description
          </label>
          <textarea
            rows={5}
            value={resume.targetJobDescription}
            onChange={(e) => updateField("targetJobDescription", e.target.value)}
            placeholder="Paste the full job description here..."
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-3 rounded-xl bg-slate-50 p-4 lg:col-span-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              Missing Keywords ({report.keywordAnalysis.missing.length})
            </h3>
            {report.keywordAnalysis.missing.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  report.keywordAnalysis.missing.forEach((kw) => addKeywordToSkills(kw));
                  setAiStatus(
                    `Added ${report.keywordAnalysis.missing.length} missing keyword(s) to Skills.`
                  );
                }}
                className="text-[11px] font-semibold text-teal-700 hover:underline"
              >
                + Add all to Skills
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {report.keywordAnalysis.missing.length === 0 ? (
              <span className="text-xs text-teal-700">
                All extracted JD keywords are covered!
              </span>
            ) : (
              report.keywordAnalysis.missing.map((kw) => (
                <button
                  key={kw}
                  type="button"
                  onClick={() => {
                    addKeywordToSkills(kw);
                    const [first] = generateGroundedBullets({
                      jobTitle: resume.targetJobTitle,
                      experienceLevel: resume.experienceLevel,
                      skills: resume.skills.flatMap((s) => s.items),
                      missingKeyword: kw,
                    });
                    if (first) appendBulletToFirstExperience(first.text);
                    setAiStatus(
                      `Added "${kw}" to Skills and inserted a grounded bullet into your latest role.`
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200 hover:bg-teal-50 hover:text-teal-800"
                >
                  <Plus className="h-3 w-3 text-teal-600" />
                  {kw}
                </button>
              ))
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            Click any missing keyword chip to add it to Skills &amp; insert a grounded bullet.
          </p>
        </div>
      </div>

      {/* Summary Before / After */}
      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-bold text-slate-900">Summary Tailoring</h3>
          </div>
          <button
            type="button"
            onClick={() => {
              updateField("summary", proposedSummary);
              setAppliedKeys((prev) => ({ ...prev, summary: true }));
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
          >
            {appliedKeys.summary ? (
              <Check className="h-3.5 w-3.5" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {appliedKeys.summary ? "Saved to Resume" : "Save Summary"}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg border border-rose-200 bg-rose-50/40 p-3 text-xs text-slate-700">
            <span className="mb-1 block text-[10px] font-bold uppercase text-rose-700">Before</span>
            {resume.summary || "(No summary yet)"}
          </div>
          <div className="rounded-lg border border-teal-200 bg-teal-50/50 p-3 text-xs text-slate-800">
            <span className="mb-1 block text-[10px] font-bold uppercase text-teal-800">
              Optimized Proposal
            </span>
            {proposedSummary}
          </div>
        </div>
      </div>

      {/* Bullet-by-Bullet Before / After */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-900">
          Bullet-by-Bullet Optimization ({bulletCandidates.length} bullets)
        </h3>
        {bulletCandidates.map((item) => (
          <div
            key={item.key}
            className="space-y-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-slate-800">
                  {item.role} {item.company ? `@ ${item.company}` : ""}
                </span>
                {item.reasons.map((r) => (
                  <span
                    key={r}
                    className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200"
                  >
                    {r}
                  </span>
                ))}
              </div>
              <button
                type="button"
                onClick={() =>
                  handleApplyBullet(item.expId, item.bulletIndex, item.proposed, item.key)
                }
                disabled={item.original === item.proposed}
                className="inline-flex items-center gap-1 rounded-lg bg-teal-700 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-40"
              >
                {appliedKeys[item.key] ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Saved
                  </>
                ) : (
                  <>
                    Save Bullet <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <span className="mb-1 block text-[10px] font-bold uppercase text-slate-500">
                  Current
                </span>
                {item.original}
              </div>
              <div className="rounded-lg border border-teal-200 bg-teal-50/40 p-3 text-xs text-slate-900">
                <span className="mb-1 block text-[10px] font-bold uppercase text-teal-800">
                  Optimized Suggestion
                </span>
                {item.proposed}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
