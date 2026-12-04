"use client";

import React, { useState } from "react";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { generateGroundedBullets, BulletSuggestion } from "@/lib/ai/bulletGenerator";

export function SectionEditor() {
  const {
    resume,
    activeSection,
    updateField,
    updateContact,
    addExperience,
    updateExperience,
    removeExperience,
    addProject,
    updateProject,
    removeProject,
    addEducation,
    updateEducation,
    removeEducation,
    addSkillGroup,
    updateSkillGroup,
    removeSkillGroup,
  } = useResumeStore();

  const [aiSuggestions, setAiSuggestions] = useState<BulletSuggestion[]>([]);
  const [activeAiExpId, setActiveAiExpId] = useState<string | null>(null);

  const handleGenerateBullets = (expId: string, roleTitle: string) => {
    const skills = resume.skills.flatMap((s) => s.items);
    setActiveAiExpId(expId);
    setAiSuggestions(
      generateGroundedBullets({
        jobTitle: roleTitle || resume.targetJobTitle,
        experienceLevel: resume.experienceLevel,
        skills,
      })
    );
  };

  if (activeSection === "contact") {
    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Contact Information</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {(
            [
              ["fullName", "Full Name", "Alex Rivera"],
              ["email", "Email Address", "alex@example.com"],
              ["phone", "Phone Number", "(415) 555-0194"],
              ["location", "Location", "San Francisco, CA"],
              ["linkedin", "LinkedIn URL", "linkedin.com/in/alexrivera"],
              ["website", "Portfolio / GitHub", "github.com/alexrivera"],
            ] as const
          ).map(([field, label, placeholder]) => (
            <label key={field} className="block">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {label}
              </span>
              <input
                type="text"
                value={resume.contact[field]}
                onChange={(e) => updateContact({ [field]: e.target.value })}
                placeholder={placeholder}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
              />
            </label>
          ))}
        </div>
      </div>
    );
  }

  if (activeSection === "experience") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Work Experience</h2>
          <button
            type="button"
            onClick={addExperience}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Role
          </button>
        </div>

        {resume.experience.map((exp) => (
          <div
            key={exp.id}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-teal-700">
                {exp.role || "New Role"} {exp.company ? `@ ${exp.company}` : ""}
              </span>
              <button
                type="button"
                onClick={() => removeExperience(exp.id)}
                className="text-slate-400 hover:text-rose-600"
                title="Remove role"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={exp.role}
                onChange={(e) => updateExperience(exp.id, { role: e.target.value })}
                placeholder="Role / Job Title"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={exp.company}
                onChange={(e) => updateExperience(exp.id, { company: e.target.value })}
                placeholder="Company"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={exp.startDate}
                onChange={(e) => updateExperience(exp.id, { startDate: e.target.value })}
                placeholder="Start (e.g., March 2022)"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={exp.endDate}
                onChange={(e) => updateExperience(exp.id, { endDate: e.target.value })}
                placeholder="End (e.g., Present)"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Bullet Points ({exp.bullets.length})
                </span>
                <button
                  type="button"
                  onClick={() => handleGenerateBullets(exp.id, exp.role)}
                  className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 ring-1 ring-teal-200 hover:bg-teal-100"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Grounded AI Bullets
                </button>
              </div>

              {exp.bullets.map((bullet, idx) => (
                <div key={idx} className="flex gap-2">
                  <textarea
                    rows={2}
                    value={bullet}
                    onChange={(e) => {
                      const next = [...exp.bullets];
                      next[idx] = e.target.value;
                      updateExperience(exp.id, { bullets: next });
                    }}
                    placeholder="Lead with a strong action verb + measurable outcome..."
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm focus:border-teal-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = exp.bullets.filter((_, i) => i !== idx);
                      updateExperience(exp.id, { bullets: next });
                    }}
                    className="self-start pt-2 text-slate-400 hover:text-rose-600"
                    title="Delete bullet"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}

              <button
                type="button"
                onClick={() => updateExperience(exp.id, { bullets: [...exp.bullets, ""] })}
                className="text-xs font-medium text-teal-700 hover:text-teal-900"
              >
                + Add blank bullet
              </button>

              {activeAiExpId === exp.id && aiSuggestions.length > 0 && (
                <div className="mt-2 space-y-2 rounded-lg border border-teal-200 bg-teal-50/60 p-3">
                  <p className="text-xs font-semibold text-teal-900">
                    Grounded Suggestions (replace [X%] / [N] with your real metrics):
                  </p>
                  {aiSuggestions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-start justify-between gap-2 rounded-md bg-white p-2 text-xs text-slate-800 ring-1 ring-slate-200"
                    >
                      <span>{s.text}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateExperience(exp.id, { bullets: [...exp.bullets, s.text] })
                        }
                        className="shrink-0 rounded bg-teal-700 px-2 py-1 font-medium text-white hover:bg-teal-800"
                      >
                        Apply
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (activeSection === "projects") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Projects</h2>
          <button
            type="button"
            onClick={addProject}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Project
          </button>
        </div>
        {resume.projects.map((proj) => (
          <div
            key={proj.id}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Project</span>
              <button
                type="button"
                onClick={() => removeProject(proj.id)}
                className="text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <input
                type="text"
                value={proj.name}
                onChange={(e) => updateProject(proj.id, { name: e.target.value })}
                placeholder="Project Name"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={proj.roleOrStack}
                onChange={(e) => updateProject(proj.id, { roleOrStack: e.target.value })}
                placeholder="Tech Stack"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={proj.date}
                onChange={(e) => updateProject(proj.id, { date: e.target.value })}
                placeholder="Date"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            {proj.bullets.map((b, i) => (
              <textarea
                key={i}
                rows={2}
                value={b}
                onChange={(e) => {
                  const next = [...proj.bullets];
                  next[i] = e.target.value;
                  updateProject(proj.id, { bullets: next });
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (activeSection === "education") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Education</h2>
          <button
            type="button"
            onClick={addEducation}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Education
          </button>
        </div>
        {resume.education.map((ed) => (
          <div
            key={ed.id}
            className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Degree</span>
              <button
                type="button"
                onClick={() => removeEducation(ed.id)}
                className="text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <input
                type="text"
                value={ed.degree}
                onChange={(e) => updateEducation(ed.id, { degree: e.target.value })}
                placeholder="Degree"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={ed.institution}
                onChange={(e) => updateEducation(ed.id, { institution: e.target.value })}
                placeholder="Institution"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={ed.graduationDate}
                onChange={(e) => updateEducation(ed.id, { graduationDate: e.target.value })}
                placeholder="Graduation (e.g., May 2019)"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
              <input
                type="text"
                value={ed.details}
                onChange={(e) => updateEducation(ed.id, { details: e.target.value })}
                placeholder="Honors / GPA (optional)"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (activeSection === "skills") {
    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Categorized Skills</h2>
          <button
            type="button"
            onClick={addSkillGroup}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Category
          </button>
        </div>
        {resume.skills.map((group) => (
          <div
            key={group.id}
            className="space-y-2 rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={group.category}
                onChange={(e) => updateSkillGroup(group.id, { category: e.target.value })}
                placeholder="Category (e.g., Languages)"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium"
              />
              <button
                type="button"
                onClick={() => removeSkillGroup(group.id)}
                className="text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <input
              type="text"
              value={group.items.join(", ")}
              onChange={(e) =>
                updateSkillGroup(group.id, {
                  items: e.target.value
                    .split(",")
                    .map((x) => x.trim())
                    .filter(Boolean),
                })
              }
              placeholder="Comma-separated skills (e.g., TypeScript, React, Next.js)"
              className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
            />
          </div>
        ))}
      </div>
    );
  }

  // summary
  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-base font-semibold text-slate-900">Summary & Target Role</h2>
      <label className="block">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Professional Summary (25–85 words)
        </span>
        <textarea
          rows={4}
          value={resume.summary}
          onChange={(e) => updateField("summary", e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        />
      </label>
      <label className="block">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Target Job Title
        </span>
        <input
          type="text"
          value={resume.targetJobTitle}
          onChange={(e) => updateField("targetJobTitle", e.target.value)}
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        />
      </label>
      <label className="block">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Target Job Description (for Keyword Targeting)
        </span>
        <textarea
          rows={6}
          value={resume.targetJobDescription}
          onChange={(e) => updateField("targetJobDescription", e.target.value)}
          placeholder="Paste the job posting here..."
          className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
        />
      </label>
    </div>
  );
}
