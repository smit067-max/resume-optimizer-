"use client";

import React, { useState } from "react";
import { CheckCircle2, FilePlus2, FileUp, Loader2, Sparkles, X } from "lucide-react";
import { ExperienceLevel, ResumeContent } from "@/types/resume";
import { buildResumeFromScratch } from "@/lib/generator/hybridResumeEngine";

interface UploadResumeModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (parsed: ResumeContent) => void;
  onCreateBlank: () => void;
}

export function UploadResumeModal({
  open,
  onClose,
  onImport,
  onCreateBlank,
}: UploadResumeModalProps) {
  const [mode, setMode] = useState<"upload" | "scratch">("upload");
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ResumeContent | null>(null);
  const [rawText, setRawText] = useState<string>("");

  // Hybrid Build-From-Scratch form state
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [targetRole, setTargetRole] = useState("Software Engineer");
  const [companyName, setCompanyName] = useState("");
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>("mid_senior");
  const [skillsInput, setSkillsInput] = useState("React, TypeScript, Node.js, SQL");
  const [jdInput, setJdInput] = useState("");

  if (!open) return null;

  const handleFile = async (file: File) => {
    setError(null);
    setLoading(true);
    setParsed(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/parse-resume", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to parse file.");
      }
      setParsed(data.parsedResume);
      setRawText(data.rawText || "");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateFromScratch = (e: React.FormEvent) => {
    e.preventDefault();
    const generated = buildResumeFromScratch({
      fullName,
      email,
      targetRole,
      companyName,
      experienceLevel,
      skills: skillsInput.split(",").map((s) => s.trim()).filter(Boolean),
      jobDescription: jdInput,
    });
    onImport(generated);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-100 pb-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">Create or Upload Resume</h2>
            <p className="text-xs text-slate-500">
              Upload an existing file, generate from scratch with our Hybrid Engine, or start blank.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-3 flex gap-1 rounded-lg bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMode("upload")}
            className={`flex-1 rounded-md py-1.5 transition ${
              mode === "upload" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            Upload Resume (PDF / DOCX)
          </button>
          <button
            type="button"
            onClick={() => setMode("scratch")}
            className={`flex-1 rounded-md py-1.5 transition ${
              mode === "scratch" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
            }`}
          >
            Build From Scratch (Hybrid Engine)
          </button>
        </div>

        {mode === "upload" ? (
          <div className="mt-4 space-y-4">
            <label
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                const file = e.dataTransfer.files?.[0];
                if (file) handleFile(file);
              }}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition ${
                dragging
                  ? "border-teal-600 bg-teal-50/60"
                  : "border-slate-300 bg-slate-50/60 hover:border-teal-500 hover:bg-slate-50"
              }`}
            >
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                }}
              />
              {loading ? (
                <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
              ) : (
                <FileUp className="h-8 w-8 text-teal-600" />
              )}
              <p className="mt-2 text-sm font-semibold text-slate-800">
                {loading ? "Parsing resume text..." : "Drop your resume here, or click to browse"}
              </p>
              <p className="mt-1 text-xs text-slate-500">Supports PDF, DOCX, and TXT up to 5 MB</p>
            </label>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            {parsed && (
              <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-4">
                <div className="flex items-center gap-2 text-xs font-semibold text-teal-900">
                  <CheckCircle2 className="h-4 w-4 text-teal-600" />
                  <span>Parsed Successfully — Ready to Import</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-slate-700 sm:grid-cols-4">
                  <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                    <span className="block text-[10px] uppercase text-slate-400">Candidate</span>
                    <strong className="block truncate">{parsed.contact.fullName || "Unknown"}</strong>
                  </div>
                  <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                    <span className="block text-[10px] uppercase text-slate-400">Experience</span>
                    <strong>{parsed.experience.length} role(s)</strong>
                  </div>
                  <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                    <span className="block text-[10px] uppercase text-slate-400">Education</span>
                    <strong>{parsed.education.length} entry(s)</strong>
                  </div>
                  <div className="rounded-lg bg-white p-2 ring-1 ring-slate-200">
                    <span className="block text-[10px] uppercase text-slate-400">Skill Groups</span>
                    <strong>{parsed.skills.length} group(s)</strong>
                  </div>
                </div>
                {rawText && (
                  <details className="text-xs text-slate-600">
                    <summary className="cursor-pointer font-medium text-teal-800">
                      Inspect extracted plain text ({rawText.length} chars)
                    </summary>
                    <pre className="mt-2 max-h-36 overflow-auto rounded-lg bg-slate-950 p-2.5 font-mono text-[11px] text-emerald-300">
                      {rawText}
                    </pre>
                  </details>
                )}
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onImport(parsed);
                      onClose();
                    }}
                    className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Open in Resume Studio
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleGenerateFromScratch} className="mt-4 space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Full Name *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Email (optional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
                placeholder="Target Role (e.g., Data Analyst) *"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <select
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              >
                <option value="internship">Internship</option>
                <option value="entry">Entry level</option>
                <option value="associate">Associate</option>
                <option value="junior">Junior level</option>
                <option value="mid_senior">Mid-Senior level</option>
                <option value="director">Director</option>
                <option value="executive">Executive</option>
              </select>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="Recent Company (optional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
              <input
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                placeholder="Skills (comma-separated)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs"
              />
            </div>
            <textarea
              rows={3}
              value={jdInput}
              onChange={(e) => setJdInput(e.target.value)}
              placeholder="Optional: Paste target Job Description for instant Hybrid keyword matching..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Sparkles className="h-3.5 w-3.5" />
                Generate Full Resume (Zero AI Key Needed)
              </button>
            </div>
          </form>
        )}

        {/* Start Fresh Footer */}
        <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
          <span className="text-xs text-slate-500">Prefer an empty template?</span>
          <button
            type="button"
            onClick={() => {
              onCreateBlank();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <FilePlus2 className="h-3.5 w-3.5" />
            Create Blank Resume
          </button>
        </div>
      </div>
    </div>
  );
}
