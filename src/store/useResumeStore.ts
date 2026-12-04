"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  ApplicationStatus,
  EducationEntry,
  ExperienceEntry,
  JobApplication,
  ProjectEntry,
  ResumeContent,
  ResumeSectionKey,
  SkillGroup,
  StyleConfig,
  TemplateId,
  WorkspaceTab,
} from "@/types/resume";
import { SAMPLE_RESUME } from "@/lib/sampleResume";

const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

const INITIAL_APPLICATIONS: JobApplication[] = [
  {
    id: "app-1",
    company: "Vercel",
    role: "Senior Software Engineer, Frontend Platform",
    location: "Remote (US)",
    salary: "$185K",
    jobUrl: "https://vercel.com/careers",
    jobDescription: SAMPLE_RESUME.targetJobDescription,
    status: "interviewing",
    appliedDate: "2026-11-28",
    followUpDate: "2026-12-06",
    resumeId: SAMPLE_RESUME.id,
    matchScore: 91,
    recruiterName: "Maya Lin",
    recruiterEmail: "maya.lin@vercel.com",
    notes: "Completed technical screen; system design round scheduled next week.",
    updatedAt: "2026-12-03",
  },
  {
    id: "app-2",
    company: "Linear",
    role: "Senior Frontend Engineer",
    location: "San Francisco, CA / Remote",
    salary: "$190K",
    jobUrl: "https://linear.app/careers",
    jobDescription:
      "Looking for a Senior Frontend Engineer experienced in React, TypeScript, Web Performance, Design Systems, and GraphQL.",
    status: "applied",
    appliedDate: "2026-12-01",
    followUpDate: "2026-12-08",
    resumeId: SAMPLE_RESUME.id,
    matchScore: 86,
    recruiterName: "",
    recruiterEmail: "",
    notes: "Submitted tailored resume focusing on virtualization & p95 latency.",
    updatedAt: "2026-12-01",
  },
  {
    id: "app-3",
    company: "Anthropic",
    role: "Product Engineer, Claude Web",
    location: "San Francisco, CA",
    salary: "$210K",
    jobUrl: "https://anthropic.com/careers",
    jobDescription:
      "Seeking a Product Engineer fluent in TypeScript, React, Next.js, Node.js, and streaming AI interfaces.",
    status: "saved",
    appliedDate: "",
    followUpDate: "2026-12-05",
    resumeId: SAMPLE_RESUME.id,
    matchScore: 84,
    recruiterName: "",
    recruiterEmail: "",
    notes: "Need to run AI Optimizer for streaming UI keywords before applying.",
    updatedAt: "2026-12-04",
  },
];

function makeBlankResume(): ResumeContent {
  return {
    id: uid("resume"),
    title: "Untitled Resume",
    experienceLevel: "mid_senior",
    templateId: "modern",
    styleConfig: { ...SAMPLE_RESUME.styleConfig },
    contact: {
      fullName: "",
      email: "",
      phone: "",
      location: "",
      linkedin: "",
      website: "",
    },
    summary: "",
    experience: [
      {
        id: uid("exp"),
        role: "",
        company: "",
        location: "",
        startDate: "",
        endDate: "Present",
        bullets: [""],
      },
    ],
    projects: [],
    education: [],
    skills: [{ id: uid("skill"), category: "Technical Skills", items: [] }],
    targetJobTitle: "",
    targetJobDescription: "",
  };
}

interface ResumeStore {
  workspaceTab: WorkspaceTab;
  setWorkspaceTab: (tab: WorkspaceTab) => void;

  resumes: ResumeContent[];
  activeResumeId: string;
  resume: ResumeContent; // mirror of active resume for seamless component reads
  activeSection: ResumeSectionKey;

  applications: JobApplication[];

  setActiveSection: (section: ResumeSectionKey) => void;
  switchResume: (id: string) => void;
  createBlankResume: () => void;
  importResume: (parsed: ResumeContent) => void;
  deleteResume: (id: string) => void;

  updateField: <K extends keyof ResumeContent>(key: K, value: ResumeContent[K]) => void;
  updateContact: (patch: Partial<ResumeContent["contact"]>) => void;
  updateStyle: (patch: Partial<StyleConfig>) => void;
  setTemplate: (templateId: TemplateId) => void;

  addExperience: () => void;
  updateExperience: (id: string, patch: Partial<ExperienceEntry>) => void;
  removeExperience: (id: string) => void;

  addProject: () => void;
  updateProject: (id: string, patch: Partial<ProjectEntry>) => void;
  removeProject: (id: string) => void;

  addEducation: () => void;
  updateEducation: (id: string, patch: Partial<EducationEntry>) => void;
  removeEducation: (id: string) => void;

  addSkillGroup: () => void;
  updateSkillGroup: (id: string, patch: Partial<SkillGroup>) => void;
  removeSkillGroup: (id: string) => void;

  appendBulletToFirstExperience: (bullet: string) => void;
  addKeywordToSkills: (keyword: string) => void;
  resetToSample: () => void;

  // CRM Actions
  addApplication: (app: Omit<JobApplication, "id" | "updatedAt">) => void;
  updateApplication: (id: string, patch: Partial<JobApplication>) => void;
  updateApplicationStatus: (id: string, status: ApplicationStatus) => void;
  deleteApplication: (id: string) => void;
  optimizeResumeForApplication: (appId: string) => void;
}

function updateActiveResume(
  state: ResumeStore,
  updater: (curr: ResumeContent) => ResumeContent
): Partial<ResumeStore> {
  const updated = updater(state.resume);
  return {
    resume: updated,
    resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
  };
}

export const useResumeStore = create<ResumeStore>()(
  persist(
    (set, get) => ({
      workspaceTab: "studio",
      setWorkspaceTab: (workspaceTab) => set({ workspaceTab }),

      resumes: [SAMPLE_RESUME],
      activeResumeId: SAMPLE_RESUME.id,
      resume: SAMPLE_RESUME,
      activeSection: "experience",

      applications: INITIAL_APPLICATIONS,

      setActiveSection: (activeSection) => set({ activeSection }),

      switchResume: (id) => {
        const found = get().resumes.find((r) => r.id === id);
        if (found) {
          set({ activeResumeId: found.id, resume: found });
        }
      },

      createBlankResume: () => {
        const blank = makeBlankResume();
        set((state) => ({
          resumes: [blank, ...state.resumes],
          activeResumeId: blank.id,
          resume: blank,
          activeSection: "contact",
          workspaceTab: "studio",
        }));
      },

      importResume: (parsed) =>
        set((state) => ({
          resumes: [parsed, ...state.resumes],
          activeResumeId: parsed.id,
          resume: parsed,
          activeSection: "contact",
          workspaceTab: "studio",
        })),

      deleteResume: (id) =>
        set((state) => {
          if (state.resumes.length <= 1) return state;
          const remaining = state.resumes.filter((r) => r.id !== id);
          const nextActive =
            state.activeResumeId === id ? remaining[0] : state.resume;
          return {
            resumes: remaining,
            activeResumeId: nextActive.id,
            resume: nextActive,
          };
        }),

      updateField: (key, value) =>
        set((state) => updateActiveResume(state, (r) => ({ ...r, [key]: value }))),

      updateContact: (patch) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            contact: { ...r.contact, ...patch },
          }))
        ),

      updateStyle: (patch) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            styleConfig: { ...r.styleConfig, ...patch },
          }))
        ),

      setTemplate: (templateId) =>
        set((state) => updateActiveResume(state, (r) => ({ ...r, templateId }))),

      addExperience: () =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            experience: [
              {
                id: uid("exp"),
                role: "",
                company: "",
                location: "",
                startDate: "",
                endDate: "Present",
                bullets: [""],
              },
              ...r.experience,
            ],
          }))
        ),

      updateExperience: (id, patch) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            experience: r.experience.map((item) =>
              item.id === id ? { ...item, ...patch } : item
            ),
          }))
        ),

      removeExperience: (id) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            experience: r.experience.filter((item) => item.id !== id),
          }))
        ),

      addProject: () =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            projects: [
              ...r.projects,
              { id: uid("proj"), name: "", roleOrStack: "", date: "", bullets: [""] },
            ],
          }))
        ),

      updateProject: (id, patch) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            projects: r.projects.map((item) =>
              item.id === id ? { ...item, ...patch } : item
            ),
          }))
        ),

      removeProject: (id) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            projects: r.projects.filter((item) => item.id !== id),
          }))
        ),

      addEducation: () =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            education: [
              ...r.education,
              {
                id: uid("edu"),
                degree: "",
                institution: "",
                location: "",
                graduationDate: "",
                details: "",
              },
            ],
          }))
        ),

      updateEducation: (id, patch) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            education: r.education.map((item) =>
              item.id === id ? { ...item, ...patch } : item
            ),
          }))
        ),

      removeEducation: (id) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            education: r.education.filter((item) => item.id !== id),
          }))
        ),

      addSkillGroup: () =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            skills: [...r.skills, { id: uid("skill"), category: "Other", items: [] }],
          }))
        ),

      updateSkillGroup: (id, patch) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            skills: r.skills.map((item) =>
              item.id === id ? { ...item, ...patch } : item
            ),
          }))
        ),

      removeSkillGroup: (id) =>
        set((state) =>
          updateActiveResume(state, (r) => ({
            ...r,
            skills: r.skills.filter((item) => item.id !== id),
          }))
        ),

      appendBulletToFirstExperience: (bullet) =>
        set((state) =>
          updateActiveResume(state, (r) => {
            if (r.experience.length === 0) return r;
            const [first, ...rest] = r.experience;
            return {
              ...r,
              experience: [{ ...first, bullets: [...first.bullets, bullet] }, ...rest],
            };
          })
        ),

      addKeywordToSkills: (keyword) =>
        set((state) =>
          updateActiveResume(state, (r) => {
            const clean = keyword.trim();
            if (!clean) return r;
            const alreadyExists = r.skills.some((g) =>
              g.items.some((item) => item.toLowerCase() === clean.toLowerCase())
            );
            if (alreadyExists) return r;
            if (r.skills.length === 0) {
              return {
                ...r,
                skills: [{ id: uid("skill"), category: "Technical Skills", items: [clean] }],
              };
            }
            const [first, ...rest] = r.skills;
            return {
              ...r,
              skills: [{ ...first, items: [...first.items, clean] }, ...rest],
            };
          })
        ),

      resetToSample: () =>
        set({
          resumes: [SAMPLE_RESUME],
          activeResumeId: SAMPLE_RESUME.id,
          resume: SAMPLE_RESUME,
          activeSection: "experience",
        }),

      addApplication: (app) =>
        set((state) => ({
          applications: [
            {
              ...app,
              id: uid("app"),
              updatedAt: new Date().toISOString().slice(0, 10),
            },
            ...state.applications,
          ],
        })),

      updateApplication: (id, patch) =>
        set((state) => ({
          applications: state.applications.map((a) =>
            a.id === id
              ? { ...a, ...patch, updatedAt: new Date().toISOString().slice(0, 10) }
              : a
          ),
        })),

      updateApplicationStatus: (id, status) =>
        set((state) => ({
          applications: state.applications.map((a) =>
            a.id === id
              ? {
                  ...a,
                  status,
                  appliedDate:
                    status === "applied" && !a.appliedDate
                      ? new Date().toISOString().slice(0, 10)
                      : a.appliedDate,
                  updatedAt: new Date().toISOString().slice(0, 10),
                }
              : a
          ),
        })),

      deleteApplication: (id) =>
        set((state) => ({
          applications: state.applications.filter((a) => a.id !== id),
        })),

      optimizeResumeForApplication: (appId) => {
        const state = get();
        const app = state.applications.find((a) => a.id === appId);
        if (!app) return;
        const targetResume =
          state.resumes.find((r) => r.id === app.resumeId) ?? state.resume;
        const updated: ResumeContent = {
          ...targetResume,
          targetJobTitle: app.role,
          targetJobDescription: app.jobDescription || targetResume.targetJobDescription,
        };
        set({
          activeResumeId: updated.id,
          resume: updated,
          resumes: state.resumes.map((r) => (r.id === updated.id ? updated : r)),
          workspaceTab: "optimizer",
        });
      },
    }),
    {
      name: "reziflow-studio-storage-v1",
      partialize: (state) => ({
        resumes: state.resumes,
        activeResumeId: state.activeResumeId,
        resume: state.resume,
        applications: state.applications,
      }),
    }
  )
);
