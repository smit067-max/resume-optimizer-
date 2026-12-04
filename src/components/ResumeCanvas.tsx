"use client";

import React from "react";
import { ResumeContent } from "@/types/resume";

interface ResumeCanvasProps {
  resume: ResumeContent;
  canvasRef?: React.RefObject<HTMLDivElement | null>;
}

export function ResumeCanvas({ resume, canvasRef }: ResumeCanvasProps) {
  const { styleConfig, templateId, contact, summary, experience, projects, education, skills } =
    resume;

  const isCenteredHeader = templateId === "harvard" || templateId === "standard";
  const isModern = templateId === "modern";
  const isJakes = templateId === "jakes";

  const accent = isModern ? styleConfig.accentColor : "#111827";
  const fontFamilyMap: Record<string, string> = {
    Merriweather: "Georgia, Cambria, 'Times New Roman', serif",
    "Times New Roman": "'Times New Roman', Times, serif",
    "Source Sans 3": "ui-sans-serif, system-ui, -apple-system, sans-serif",
    Inter: "Inter, ui-sans-serif, system-ui, sans-serif",
  };

  const contactItems = [
    contact.location,
    contact.email,
    contact.phone,
    contact.linkedin,
    contact.website,
  ].filter(Boolean);

  const sectionHeadingStyle: React.CSSProperties = {
    color: accent,
    borderBottom: styleConfig.showDividers ? `1px solid ${isModern ? accent : "#d1d5db"}` : "none",
    paddingBottom: styleConfig.showDividers ? "2px" : "0",
    marginTop: `${styleConfig.sectionSpacing}px`,
    marginBottom: "6px",
  };

  return (
    <div
      id="resume-print-canvas"
      ref={canvasRef}
      className="mx-auto w-full max-w-[816px] bg-white text-slate-900 shadow-lg ring-1 ring-slate-200"
      style={{
        fontFamily: fontFamilyMap[styleConfig.fontFamily] ?? fontFamilyMap["Source Sans 3"],
        fontSize: `${styleConfig.fontSizePt}pt`,
        lineHeight: styleConfig.lineHeight,
        padding: isJakes ? "32px 36px" : "40px 44px",
        minHeight: styleConfig.pageSize === "a4" ? "1123px" : "1056px",
      }}
    >
      {/* Header (inside body for ATS safety) */}
      <header className={isCenteredHeader ? "text-center" : "text-left"}>
        <h1
          className="font-bold tracking-tight"
          style={{
            fontSize: `${styleConfig.fontSizePt + 8}pt`,
            color: accent,
          }}
        >
          {contact.fullName || "Your Name"}
        </h1>
        <p className="mt-1 text-slate-600" style={{ fontSize: `${styleConfig.fontSizePt - 1}pt` }}>
          {contactItems.join("  •  ")}
        </p>
      </header>

      {/* Summary */}
      {summary.trim() && (
        <section>
          <h2
            className={`font-bold uppercase tracking-wider ${isCenteredHeader && templateId === "harvard" ? "text-center" : ""}`}
            style={{ ...sectionHeadingStyle, fontSize: `${styleConfig.fontSizePt + 0.5}pt` }}
          >
            Summary
          </h2>
          <p className="text-slate-800">{summary}</p>
        </section>
      )}

      {/* Experience */}
      {experience.length > 0 && (
        <section>
          <h2
            className={`font-bold uppercase tracking-wider ${isCenteredHeader && templateId === "harvard" ? "text-center" : ""}`}
            style={{ ...sectionHeadingStyle, fontSize: `${styleConfig.fontSizePt + 0.5}pt` }}
          >
            Experience
          </h2>
          <div className="space-y-2.5">
            {experience.map((exp) => (
              <div key={exp.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-900">{exp.role || "Role Title"}</span>
                    {exp.company && <span className="text-slate-700"> | {exp.company}</span>}
                  </div>
                  <div className="text-slate-600" style={{ fontSize: `${styleConfig.fontSizePt - 1}pt` }}>
                    {exp.startDate} – {exp.endDate}
                    {exp.location ? ` · ${exp.location}` : ""}
                  </div>
                </div>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-800">
                  {exp.bullets
                    .filter((b) => b.trim().length > 0)
                    .map((bullet, i) => (
                      <li key={i}>{bullet}</li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Projects */}
      {projects.length > 0 && (
        <section>
          <h2
            className={`font-bold uppercase tracking-wider ${isCenteredHeader && templateId === "harvard" ? "text-center" : ""}`}
            style={{ ...sectionHeadingStyle, fontSize: `${styleConfig.fontSizePt + 0.5}pt` }}
          >
            Projects
          </h2>
          <div className="space-y-2">
            {projects.map((proj) => (
              <div key={proj.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-900">{proj.name}</span>
                    {proj.roleOrStack && (
                      <span className="text-slate-600"> ({proj.roleOrStack})</span>
                    )}
                  </div>
                  {proj.date && (
                    <span
                      className="text-slate-600"
                      style={{ fontSize: `${styleConfig.fontSizePt - 1}pt` }}
                    >
                      {proj.date}
                    </span>
                  )}
                </div>
                <ul className="mt-1 list-disc space-y-0.5 pl-5 text-slate-800">
                  {proj.bullets
                    .filter((b) => b.trim().length > 0)
                    .map((bullet, i) => (
                      <li key={i}>{bullet}</li>
                    ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Education */}
      {education.length > 0 && (
        <section>
          <h2
            className={`font-bold uppercase tracking-wider ${isCenteredHeader && templateId === "harvard" ? "text-center" : ""}`}
            style={{ ...sectionHeadingStyle, fontSize: `${styleConfig.fontSizePt + 0.5}pt` }}
          >
            Education
          </h2>
          <div className="space-y-1.5">
            {education.map((ed) => (
              <div key={ed.id}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <span className="font-semibold text-slate-900">{ed.degree}</span>
                    {ed.institution && <span className="text-slate-700"> | {ed.institution}</span>}
                  </div>
                  <span
                    className="text-slate-600"
                    style={{ fontSize: `${styleConfig.fontSizePt - 1}pt` }}
                  >
                    {ed.graduationDate}
                    {ed.location ? ` · ${ed.location}` : ""}
                  </span>
                </div>
                {ed.details.trim() && (
                  <p
                    className="text-slate-600"
                    style={{ fontSize: `${styleConfig.fontSizePt - 0.5}pt` }}
                  >
                    {ed.details}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Skills */}
      {skills.length > 0 && (
        <section>
          <h2
            className={`font-bold uppercase tracking-wider ${isCenteredHeader && templateId === "harvard" ? "text-center" : ""}`}
            style={{ ...sectionHeadingStyle, fontSize: `${styleConfig.fontSizePt + 0.5}pt` }}
          >
            Skills
          </h2>
          <div className="space-y-1">
            {skills.map((group) => (
              <p key={group.id} className="text-slate-800">
                <span className="font-semibold">{group.category}: </span>
                <span>{group.items.join(", ")}</span>
              </p>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
