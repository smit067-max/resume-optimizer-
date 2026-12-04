export type ExperienceLevel =
  | "internship"
  | "entry"
  | "associate"
  | "junior"
  | "mid_senior"
  | "director"
  | "executive";

export type TemplateId = "standard" | "modern" | "harvard" | "jakes";

export type ResumeSectionKey =
  | "contact"
  | "experience"
  | "projects"
  | "education"
  | "skills"
  | "summary"
  | "preview";

export type WorkspaceTab = "studio" | "optimizer" | "crm";

export type ApplicationStatus =
  | "saved"
  | "applied"
  | "interviewing"
  | "offer"
  | "rejected";

export interface JobApplication {
  id: string;
  company: string;
  role: string;
  location: string;
  salary: string;
  jobUrl: string;
  jobDescription: string;
  status: ApplicationStatus;
  appliedDate: string;
  followUpDate: string;
  resumeId: string;
  matchScore: number;
  recruiterName: string;
  recruiterEmail: string;
  notes: string;
  updatedAt: string;
}

export interface ContactInfo {
  fullName: string;
  email: string;
  phone: string;
  location: string;
  linkedin: string;
  website: string;
}

export interface ExperienceEntry {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  bullets: string[];
}

export interface ProjectEntry {
  id: string;
  name: string;
  roleOrStack: string;
  date: string;
  bullets: string[];
}

export interface EducationEntry {
  id: string;
  degree: string;
  institution: string;
  location: string;
  graduationDate: string;
  details: string;
}

export interface SkillGroup {
  id: string;
  category: string;
  items: string[];
}

export interface StyleConfig {
  fontFamily: "Merriweather" | "Source Sans 3" | "Times New Roman" | "Inter";
  fontSizePt: number;
  lineHeight: number;
  sectionSpacing: number;
  pageSize: "letter" | "a4";
  accentColor: string;
  showDividers: boolean;
}

export interface ResumeContent {
  id: string;
  title: string;
  experienceLevel: ExperienceLevel;
  templateId: TemplateId;
  styleConfig: StyleConfig;
  contact: ContactInfo;
  summary: string;
  experience: ExperienceEntry[];
  projects: ProjectEntry[];
  education: EducationEntry[];
  skills: SkillGroup[];
  targetJobTitle: string;
  targetJobDescription: string;
}

export type CheckSeverity = "pass" | "warning" | "critical";

export type ScoreCategory =
  | "content"
  | "format"
  | "optimization"
  | "bestPractices"
  | "applicationReady";

export interface ScoreCheckResult {
  id: string;
  category: ScoreCategory;
  title: string;
  severity: CheckSeverity;
  message: string;
  targetSection?: ResumeSectionKey;
  targetEntryId?: string;
}

export interface CategoryScore {
  category: ScoreCategory;
  label: string;
  score: number;
  maxScore: number;
  weight: number;
}

export interface KeywordAnalysis {
  matchedExact: string[];
  matchedSynonym: Array<{ jdTerm: string; resumeTerm: string }>;
  missing: string[];
  matchRate: number;
}

export interface ResumeScoreReport {
  totalScore: number;
  band: "Excellent" | "Good" | "Needs improvement" | "Critical";
  categories: CategoryScore[];
  checks: ScoreCheckResult[];
  keywordAnalysis: KeywordAnalysis;
  wordCount: number;
  estimatedPages: number;
}
