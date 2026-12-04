"use client";

import React, { useMemo, useState } from "react";
import {
  Briefcase,
  ExternalLink,
  Plus,
  Search,
  Sparkles,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useResumeStore } from "@/store/useResumeStore";
import { ApplicationStatus, JobApplication } from "@/types/resume";

const STATUS_META: Record<
  ApplicationStatus,
  { label: string; badgeClass: string }
> = {
  saved: { label: "Saved", badgeClass: "bg-slate-100 text-slate-700 ring-slate-200" },
  applied: { label: "Applied", badgeClass: "bg-blue-50 text-blue-700 ring-blue-200" },
  interviewing: {
    label: "Interviewing",
    badgeClass: "bg-teal-50 text-teal-800 ring-teal-200",
  },
  offer: { label: "Offer", badgeClass: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
  rejected: { label: "Rejected", badgeClass: "bg-rose-50 text-rose-700 ring-rose-200" },
};

export function CrmTrackerView() {
  const {
    applications,
    resumes,
    resume,
    addApplication,
    updateApplication,
    updateApplicationStatus,
    deleteApplication,
    optimizeResumeForApplication,
  } = useResumeStore();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | "all">("all");
  const [showAddForm, setShowAddForm] = useState(false);

  const [draft, setDraft] = useState({
    company: "",
    role: "",
    location: "",
    salary: "",
    jobUrl: "",
    jobDescription: "",
    status: "saved" as ApplicationStatus,
    appliedDate: "",
    followUpDate: "",
    recruiterName: "",
    recruiterEmail: "",
    notes: "",
  });

  const stats = useMemo(() => {
    const total = applications.length;
    const byStatus = {
      saved: applications.filter((a) => a.status === "saved").length,
      applied: applications.filter((a) => a.status === "applied").length,
      interviewing: applications.filter((a) => a.status === "interviewing").length,
      offer: applications.filter((a) => a.status === "offer").length,
      rejected: applications.filter((a) => a.status === "rejected").length,
    };
    const submitted = total - byStatus.saved;
    const responded = byStatus.interviewing + byStatus.offer;
    const responseRate = submitted > 0 ? Math.round((responded / submitted) * 100) : 0;
    return { total, byStatus, responseRate };
  }, [applications]);

  const filtered = useMemo(() => {
    return applications.filter((app) => {
      const matchesStatus = statusFilter === "all" || app.status === statusFilter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q ||
        app.company.toLowerCase().includes(q) ||
        app.role.toLowerCase().includes(q) ||
        app.recruiterName.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [applications, query, statusFilter]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.company.trim() || !draft.role.trim()) return;
    addApplication({
      ...draft,
      resumeId: resume.id,
      matchScore: 80,
    });
    setDraft({
      company: "",
      role: "",
      location: "",
      salary: "",
      jobUrl: "",
      jobDescription: "",
      status: "saved",
      appliedDate: "",
      followUpDate: "",
      recruiterName: "",
      recruiterEmail: "",
      notes: "",
    });
    setShowAddForm(false);
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      {/* Header + Add CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Job Application CRM & Pipeline</h2>
          <p className="text-xs text-slate-500">
            Track every application, recruiter contact, follow-up date, and tailored resume version.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800"
        >
          <Plus className="h-4 w-4" />
          Add Application
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
          <span className="text-[11px] font-medium text-slate-500">Total Records</span>
          <p className="mt-1 text-2xl font-bold text-slate-900">{stats.total}</p>
        </div>
        {(Object.keys(STATUS_META) as ApplicationStatus[]).map((st) => (
          <div key={st} className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs">
            <span className="text-[11px] font-medium text-slate-500">{STATUS_META[st].label}</span>
            <p className="mt-1 text-2xl font-bold text-slate-900">{stats.byStatus[st]}</p>
          </div>
        ))}
        <div className="rounded-xl border border-teal-200 bg-teal-50/60 p-3.5 shadow-xs">
          <span className="text-[11px] font-medium text-teal-800">Interview Rate</span>
          <p className="mt-1 text-2xl font-bold text-teal-900">{stats.responseRate}%</p>
        </div>
      </div>

      {/* Add Application Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="space-y-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <h3 className="text-sm font-semibold text-slate-900">New Application Record</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <input
              required
              type="text"
              placeholder="Company *"
              value={draft.company}
              onChange={(e) => setDraft({ ...draft, company: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              required
              type="text"
              placeholder="Role / Job Title *"
              value={draft.role}
              onChange={(e) => setDraft({ ...draft, role: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Location (e.g., Remote)"
              value={draft.location}
              onChange={(e) => setDraft({ ...draft, location: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Compensation (e.g., $180K)"
              value={draft.salary}
              onChange={(e) => setDraft({ ...draft, salary: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Recruiter Name"
              value={draft.recruiterName}
              onChange={(e) => setDraft({ ...draft, recruiterName: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Recruiter Email"
              value={draft.recruiterEmail}
              onChange={(e) => setDraft({ ...draft, recruiterEmail: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <input
              type="url"
              placeholder="Job Posting URL"
              value={draft.jobUrl}
              onChange={(e) => setDraft({ ...draft, jobUrl: e.target.value })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <select
              value={draft.status}
              onChange={(e) => setDraft({ ...draft, status: e.target.value as ApplicationStatus })}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              {(Object.keys(STATUS_META) as ApplicationStatus[]).map((st) => (
                <option key={st} value={st}>
                  Status: {STATUS_META[st].label}
                </option>
              ))}
            </select>
            <input
              type="date"
              value={draft.followUpDate}
              onChange={(e) => setDraft({ ...draft, followUpDate: e.target.value })}
              title="Follow-up Date"
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <textarea
            rows={3}
            placeholder="Paste Job Description (used for AI Resume Optimization)..."
            value={draft.jobDescription}
            onChange={(e) => setDraft({ ...draft, jobDescription: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <input
            type="text"
            placeholder="CRM Notes (referral, interview stage, next steps)..."
            value={draft.notes}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-teal-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              Save Record
            </button>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company, role, or recruiter..."
            className="w-full rounded-lg border border-slate-200 py-1.5 pl-9 pr-3 text-sm focus:border-teal-600 focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter("all")}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
              statusFilter === "all"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-600 hover:text-slate-900"
            }`}
          >
            All ({applications.length})
          </button>
          {(Object.keys(STATUS_META) as ApplicationStatus[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                statusFilter === st
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-600 hover:text-slate-900"
              }`}
            >
              {STATUS_META[st].label} ({stats.byStatus[st]})
            </button>
          ))}
        </div>
      </div>

      {/* Application Cards */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
            No matching job application records. Click &ldquo;Add Application&rdquo; to track one.
          </div>
        ) : (
          filtered.map((app: JobApplication) => {
            const linkedResume = resumes.find((r) => r.id === app.resumeId);
            return (
              <div
                key={app.id}
                className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Briefcase className="h-4 w-4 text-teal-700" />
                    <span className="text-sm font-bold text-slate-900">{app.role}</span>
                    <span className="text-sm font-medium text-slate-600">@ {app.company}</span>
                    {app.salary && (
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {app.salary}
                      </span>
                    )}
                    {app.jobUrl && (
                      <a
                        href={app.jobUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-teal-700 hover:underline"
                      >
                        Posting <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                    {app.location && <span>{app.location}</span>}
                    {app.appliedDate && <span>Applied: {app.appliedDate}</span>}
                    {app.followUpDate && (
                      <span className="font-medium text-amber-700">
                        Follow-up: {app.followUpDate}
                      </span>
                    )}
                    {app.recruiterName && (
                      <span className="inline-flex items-center gap-1 text-slate-700">
                        <UserCheck className="h-3.5 w-3.5 text-teal-600" />
                        {app.recruiterName}
                        {app.recruiterEmail ? ` (${app.recruiterEmail})` : ""}
                      </span>
                    )}
                    {linkedResume && <span>Resume: {linkedResume.title}</span>}
                  </div>

                  {app.notes && (
                    <input
                      type="text"
                      value={app.notes}
                      onChange={(e) => updateApplication(app.id, { notes: e.target.value })}
                      className="w-full rounded border border-transparent bg-slate-50 px-2 py-1 text-xs text-slate-700 focus:border-slate-300 focus:bg-white focus:outline-none"
                    />
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={app.status}
                    onChange={(e) =>
                      updateApplicationStatus(app.id, e.target.value as ApplicationStatus)
                    }
                    className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ${STATUS_META[app.status].badgeClass}`}
                  >
                    {(Object.keys(STATUS_META) as ApplicationStatus[]).map((st) => (
                      <option key={st} value={st}>
                        {STATUS_META[st].label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => optimizeResumeForApplication(app.id)}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-800 ring-1 ring-teal-200 hover:bg-teal-100"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    Optimize Resume
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteApplication(app.id)}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete record"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
