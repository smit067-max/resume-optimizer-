"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  Plus,
  Sparkles,
  Target,
  XCircle,
} from "lucide-react";
import { ResumeContent, ResumeScoreReport, ResumeSectionKey } from "@/types/resume";
import { generateGroundedBullets } from "@/lib/ai/bulletGenerator";

interface ScorePanelProps {
  resume: ResumeContent;
  report: ResumeScoreReport;
  onJumpToSection: (section: ResumeSectionKey) => void;
  onAddKeywordBullet: (bullet: string) => void;
}

export function ScorePanel({
  resume,
  report,
  onJumpToSection,
  onAddKeywordBullet,
}: ScorePanelProps) {
  const [subTab, setSubTab] = useState<"score" | "keywords" | "xray">("score");
  const [skippedKeywords, setSkippedKeywords] = useState<string[]>([]);

  const bandColor =
    report.totalScore >= 90
      ? "text-teal-700 bg-teal-50 border-teal-200"
      : report.totalScore >= 70
        ? "text-emerald-700 bg-emerald-50 border-emerald-200"
        : report.totalScore >= 50
          ? "text-amber-700 bg-amber-50 border-amber-200"
          : "text-rose-700 bg-rose-50 border-rose-200";

  const visibleMissing = report.keywordAnalysis.missing.filter(
    (kw) => !skippedKeywords.includes(kw)
  );
  const nextPromptKeyword = visibleMissing[0];

  const handleAcceptMissingKeyword = (kw: string) => {
    const suggestions = generateGroundedBullets({
      jobTitle: resume.targetJobTitle || resume.experience[0]?.role || "Engineer",
      experienceLevel: resume.experienceLevel,
      skills: resume.skills.flatMap((s) => s.items),
      missingKeyword: kw,
    });
    if (suggestions[0]) {
      onAddKeywordBullet(suggestions[0].text);
    }
  };

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      {/* Top Score Header */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-4">
          <div className="relative flex h-16 w-16 items-center justify-center rounded-full border-4 border-teal-600 bg-teal-50/50">
            <span className="text-xl font-bold text-slate-900">{report.totalScore}</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">Resume Score</h3>
              <span className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${bandColor}`}>
                {report.band}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-slate-500">
              {report.wordCount} words · ~{report.estimatedPages} page(s) · 27 ATS checks
            </p>
          </div>
        </div>
      </div>

      {/* Sub-navigation */}
      <div className="flex gap-1 rounded-lg bg-slate-100 p-1 text-xs font-medium">
        <button
          type="button"
          onClick={() => setSubTab("score")}
          className={`flex-1 rounded-md px-3 py-1.5 transition ${
            subTab === "score" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Audit ({report.checks.filter((c) => c.severity !== "pass").length} issues)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("keywords")}
          className={`flex-1 rounded-md px-3 py-1.5 transition ${
            subTab === "keywords" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Keywords ({report.keywordAnalysis.matchRate}%)
        </button>
        <button
          type="button"
          onClick={() => setSubTab("xray")}
          className={`flex-1 rounded-md px-3 py-1.5 transition ${
            subTab === "xray" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
          }`}
        >
          ATS X-Ray
        </button>
      </div>

      {/* TAB 1: Score Breakdown & Checks */}
      {subTab === "score" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {report.categories.map((cat) => {
              const pct = Math.round((cat.score / cat.maxScore) * 100);
              return (
                <div key={cat.category} className="rounded-lg border border-slate-100 bg-slate-50 p-2.5">
                  <div className="flex justify-between text-xs font-medium text-slate-700">
                    <span>{cat.label}</span>
                    <span>
                      {cat.score}/{cat.maxScore}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-teal-600 transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
            {report.checks
              .slice()
              .sort((a, b) => {
                const rank = { critical: 0, warning: 1, pass: 2 };
                return rank[a.severity] - rank[b.severity];
              })
              .map((check) => (
                <button
                  key={check.id}
                  type="button"
                  onClick={() => check.targetSection && onJumpToSection(check.targetSection)}
                  className="flex w-full items-start gap-2.5 rounded-lg border border-slate-100 p-2.5 text-left transition hover:border-slate-300 hover:bg-slate-50"
                >
                  {check.severity === "pass" && (
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                  )}
                  {check.severity === "warning" && (
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                  )}
                  {check.severity === "critical" && (
                    <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-slate-800">{check.title}</p>
                    <p className="mt-0.5 text-xs text-slate-600">{check.message}</p>
                  </div>
                </button>
              ))}
          </div>
        </div>
      )}

      {/* TAB 2: Hybrid Keyword Targeting */}
      {subTab === "keywords" && (
        <div className="space-y-4">
          {nextPromptKeyword && (
            <div className="rounded-lg border border-teal-200 bg-teal-50/70 p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-900">
                <Target className="h-3.5 w-3.5" />
                <span>AI Keyword Targeting</span>
              </div>
              <p className="mt-1 text-xs text-slate-700">
                Is this missing keyword relevant to your experience?{" "}
                <strong className="text-slate-900">{nextPromptKeyword}</strong>
              </p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleAcceptMissingKeyword(nextPromptKeyword)}
                  className="inline-flex items-center gap-1 rounded-md bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Yes, add grounded bullet
                </button>
                <button
                  type="button"
                  onClick={() => setSkippedKeywords((prev) => [...prev, nextPromptKeyword])}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Skip, not relevant
                </button>
              </div>
            </div>
          )}

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Matched Keywords ({report.keywordAnalysis.matchedExact.length})
            </h4>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {report.keywordAnalysis.matchedExact.map((kw) => (
                <span
                  key={kw}
                  className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800 ring-1 ring-teal-200"
                >
                  <CheckCircle2 className="h-3 w-3" />
                  {kw}
                </span>
              ))}
            </div>
          </div>

          {report.keywordAnalysis.matchedSynonym.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Synonym Matches (Consider Adding Exact Term)
              </h4>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {report.keywordAnalysis.matchedSynonym.map((pair) => (
                  <span
                    key={pair.jdTerm}
                    className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800 ring-1 ring-amber-200"
                  >
                    {pair.jdTerm} (matched &ldquo;{pair.resumeTerm}&rdquo;)
                  </span>
                ))}
              </div>
            </div>
          )}

          <div>
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Missing Keywords ({visibleMissing.length})
            </h4>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {visibleMissing.length === 0 ? (
                <span className="text-xs text-slate-500">No missing keywords detected.</span>
              ) : (
                visibleMissing.map((kw) => (
                  <button
                    key={kw}
                    type="button"
                    onClick={() => handleAcceptMissingKeyword(kw)}
                    className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-teal-50 hover:text-teal-800"
                    title="Click to insert a grounded bullet with this keyword"
                  >
                    <Sparkles className="h-3 w-3" />
                    {kw}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: ATS Parser X-Ray (Phase 6 Feature) */}
      {subTab === "xray" && (
        <div className="space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Eye className="h-3.5 w-3.5 text-teal-600" />
            <span>Plain-Text ATS Extraction Order</span>
          </div>
          <p className="text-xs text-slate-500">
            Verifies reading order seen by Greenhouse, Lever, Ashby, and Workday parsers.
          </p>
          <pre className="max-h-[340px] overflow-auto rounded-lg border border-slate-200 bg-slate-950 p-3 font-mono text-[11px] leading-relaxed text-emerald-300">
            {[
              `NAME: ${resume.contact.fullName}`,
              `CONTACT: ${resume.contact.email} | ${resume.contact.phone} | ${resume.contact.location}`,
              `\n[SUMMARY]\n${resume.summary}`,
              `\n[EXPERIENCE]\n${resume.experience
                .map(
                  (e) =>
                    `${e.role} | ${e.company} (${e.startDate} - ${e.endDate})\n${e.bullets
                      .map((b) => `  - ${b}`)
                      .join("\n")}`
                )
                .join("\n\n")}`,
              `\n[EDUCATION]\n${resume.education
                .map((ed) => `${ed.degree} | ${ed.institution} (${ed.graduationDate})`)
                .join("\n")}`,
              `\n[SKILLS]\n${resume.skills.map((s) => `${s.category}: ${s.items.join(", ")}`).join("\n")}`,
            ].join("\n")}
          </pre>
        </div>
      )}
    </div>
  );
}
