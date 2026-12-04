"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Briefcase,
  Download,
  FileText,
  FileUp,
  Printer,
  RotateCcw,
  Sparkles,
  Wand2,
} from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { evaluateResume } from "@/lib/scoring/scoreEngine";
import { ResumeCanvas } from "@/components/ResumeCanvas";
import { ScorePanel } from "@/components/ScorePanel";
import { SectionEditor } from "@/components/SectionEditor";
import { UploadResumeModal } from "@/components/UploadResumeModal";
import { CrmTrackerView } from "@/components/CrmTrackerView";
import { AiOptimizerView } from "@/components/AiOptimizerView";
import { exportResumeToDocx } from "@/lib/export/docxExport";
import {
  ExperienceLevel,
  ResumeSectionKey,
  TemplateId,
  WorkspaceTab,
} from "@/types/resume";

const SECTION_TABS: Array<{ key: ResumeSectionKey; label: string }> = [
  { key: "contact", label: "Contact" },
  { key: "experience", label: "Experience" },
  { key: "projects", label: "Projects" },
  { key: "education", label: "Education" },
  { key: "skills", label: "Skills" },
  { key: "summary", label: "Summary & JD" },
  { key: "preview", label: "Finish up & Score" },
];

const TEMPLATES: Array<{ id: TemplateId; label: string }> = [
  { id: "modern", label: "Modern" },
  { id: "standard", label: "Standard" },
  { id: "harvard", label: "Harvard" },
  { id: "jakes", label: "Jake's" },
];

export default function HomePage() {
  const {
    workspaceTab,
    setWorkspaceTab,
    resumes,
    resume,
    applications,
    activeSection,
    setActiveSection,
    switchResume,
    createBlankResume,
    importResume,
    updateField,
    updateStyle,
    setTemplate,
    appendBulletToFirstExperience,
    resetToSample,
  } = useResumeStore();

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const [exportingDocx, setExportingDocx] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);

  const report = useMemo(() => evaluateResume(resume), [resume]);

  const handleAutoAdjust = () => {
    if (report.estimatedPages > 1) {
      updateStyle({ fontSizePt: 9.5, lineHeight: 1.25, sectionSpacing: 9 });
    } else {
      updateStyle({ fontSizePt: 10, lineHeight: 1.35, sectionSpacing: 12 });
    }
  };

  const handleDownloadDocx = async () => {
    try {
      setExportingDocx(true);
      const blob = await exportResumeToDocx(resume);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      const safeName = (resume.contact.fullName || "Resume").trim().replace(/\s+/g, "_");
      a.href = url;
      a.download = `${safeName}_Resume.docx`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setExportingDocx(false);
    }
  };

  const navItems: Array<{ key: WorkspaceTab; label: string; icon: React.ReactNode }> = [
    { key: "studio", label: "Resume Studio", icon: <FileText className="h-3.5 w-3.5" /> },
    { key: "optimizer", label: "AI Optimizer", icon: <Wand2 className="h-3.5 w-3.5" /> },
    {
      key: "crm",
      label: `Job CRM (${applications.length})`,
      icon: <Briefcase className="h-3.5 w-3.5" />,
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Bar */}
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 font-bold text-white">
                R
              </div>
              <div>
                <h1 className="text-sm font-bold text-slate-900">ReziFlow Studio</h1>
                <p className="text-[11px] text-slate-500">
                  ATS Builder · AI Optimizer · Job CRM
                </p>
              </div>
            </div>

            {/* Primary Workspace Tabs */}
            <nav className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              {navItems.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setWorkspaceTab(item.key)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                    workspaceTab === item.key
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {item.icon}
                  {item.label}
                </button>
              ))}
            </nav>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Resume Library Switcher */}
            <select
              value={resume.id}
              onChange={(e) => switchResume(e.target.value)}
              className="max-w-[200px] truncate rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
              title="Switch active resume"
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title || r.contact.fullName || "Untitled Resume"}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setUploadOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <FileUp className="h-3.5 w-3.5" />
              Upload / New
            </button>

            <select
              value={resume.experienceLevel}
              onChange={(e) => updateField("experienceLevel", e.target.value as ExperienceLevel)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
              title="Experience Level"
            >
              <option value="internship">Internship</option>
              <option value="entry">Entry level</option>
              <option value="associate">Associate</option>
              <option value="junior">Junior level</option>
              <option value="mid_senior">Mid-Senior level</option>
              <option value="director">Director</option>
              <option value="executive">Executive</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setWorkspaceTab("studio");
                setActiveSection("preview");
              }}
              className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800 ring-1 ring-teal-200"
            >
              <Sparkles className="h-3.5 w-3.5" />
              Score: {report.totalScore}/100
            </button>

            <button
              type="button"
              onClick={resetToSample}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              title="Reset to sample resume"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Guided Section Stepper (only in Studio) */}
        {workspaceTab === "studio" && (
          <div className="mx-auto flex max-w-[1440px] gap-1 overflow-x-auto px-4 pb-2 sm:px-6">
            {SECTION_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveSection(tab.key)}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  activeSection === tab.key
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* Workspace Body */}
      {workspaceTab === "crm" && <CrmTrackerView />}
      {workspaceTab === "optimizer" && <AiOptimizerView />}
      {workspaceTab === "studio" && (
        <main className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            {activeSection === "preview" ? (
              <ScorePanel
                resume={resume}
                report={report}
                onJumpToSection={setActiveSection}
                onAddKeywordBullet={(bullet) => {
                  appendBulletToFirstExperience(bullet);
                  setActiveSection("experience");
                }}
              />
            ) : (
              <>
                <SectionEditor />
                <ScorePanel
                  resume={resume}
                  report={report}
                  onJumpToSection={setActiveSection}
                  onAddKeywordBullet={(bullet) => appendBulletToFirstExperience(bullet)}
                />
              </>
            )}
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoAdjust}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Wand2 className="h-3.5 w-3.5 text-teal-600" />
                  Auto-adjust
                </button>

                <select
                  value={resume.templateId}
                  onChange={(e) => setTemplate(e.target.value as TemplateId)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  {TEMPLATES.map((t) => (
                    <option key={t.id} value={t.id}>
                      Template: {t.label}
                    </option>
                  ))}
                </select>

                <select
                  value={resume.styleConfig.fontFamily}
                  onChange={(e) =>
                    updateStyle({
                      fontFamily: e.target.value as typeof resume.styleConfig.fontFamily,
                    })
                  }
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="Source Sans 3">Source Sans 3</option>
                  <option value="Merriweather">Merriweather</option>
                  <option value="Times New Roman">Times New Roman</option>
                  <option value="Inter">Inter</option>
                </select>

                <div className="flex items-center rounded-lg border border-slate-300">
                  <button
                    type="button"
                    onClick={() =>
                      updateStyle({
                        fontSizePt: Math.max(
                          8.5,
                          Number((resume.styleConfig.fontSizePt - 0.5).toFixed(1))
                        ),
                      })
                    }
                    className="px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100"
                  >
                    -
                  </button>
                  <span className="px-2 text-xs font-medium text-slate-800">
                    {resume.styleConfig.fontSizePt}pt
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateStyle({
                        fontSizePt: Math.min(
                          11.5,
                          Number((resume.styleConfig.fontSizePt + 0.5).toFixed(1))
                        ),
                      })
                    }
                    className="px-2 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100"
                  >
                    +
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDownloadDocx}
                  disabled={exportingDocx}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <FileText className="h-3.5 w-3.5" />
                  {exportingDocx ? "Exporting..." : "DOCX"}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <Download className="h-3.5 w-3.5" />
                  PDF
                </button>
              </div>
            </div>

            <ResumeCanvas resume={resume} canvasRef={canvasRef} />
          </div>
        </main>
      )}

      <UploadResumeModal
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        onImport={importResume}
        onCreateBlank={createBlankResume}
      />
    </div>
  );
}
