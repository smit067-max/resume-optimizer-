import { ResumeContent } from "@/types/resume";
import { SAMPLE_RESUME } from "@/lib/sampleResume";

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const PHONE_RE = /(\+?\d{1,3}[\s.-]?)?\(?\d{3}\)?[\s.-]?\d{3}[\s.-]?\d{4}/;
const LINKEDIN_RE = /(?:https?:\/\/)?(?:www\.)?linkedin\.com\/in\/[A-Za-z0-9_-]+/i;
const GITHUB_OR_WEB_RE = /(?:https?:\/\/)?(?:www\.)?(?:github\.com\/[A-Za-z0-9_-]+|[a-z0-9-]+\.(?:dev|io|com|me))/i;

const SECTION_HEADERS: Record<string, "summary" | "experience" | "projects" | "education" | "skills"> = {
  summary: "summary",
  "professional summary": "summary",
  profile: "summary",
  objective: "summary",
  about: "summary",
  experience: "experience",
  "work experience": "experience",
  "professional experience": "experience",
  employment: "experience",
  projects: "projects",
  "key projects": "projects",
  education: "education",
  skills: "skills",
  "technical skills": "skills",
  "core competencies": "skills",
};

const DATE_RANGE_RE =
  /((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4})\s*[-–—to]+\s*((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{4}|\d{4}|Present|Current)/i;

const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

export function parseResumeFromText(rawText: string, fileName?: string): ResumeContent {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  const email = rawText.match(EMAIL_RE)?.[0] ?? "";
  const phone = rawText.match(PHONE_RE)?.[0] ?? "";
  const linkedin = rawText.match(LINKEDIN_RE)?.[0] ?? "";
  const websiteMatch = rawText.match(GITHUB_OR_WEB_RE)?.[0] ?? "";
  const website =
    websiteMatch && !websiteMatch.toLowerCase().includes("linkedin.com") && !email.includes(websiteMatch)
      ? websiteMatch
      : "";

  // First non-contact line is typically full name
  const firstLine =
    lines.find((l) => !EMAIL_RE.test(l) && !PHONE_RE.test(l) && l.split(/\s+/).length <= 5) ??
    "Uploaded Candidate";

  // Bucket lines by detected section heading
  const buckets: Record<"header" | "summary" | "experience" | "projects" | "education" | "skills", string[]> = {
    header: [],
    summary: [],
    experience: [],
    projects: [],
    education: [],
    skills: [],
  };

  let currentSection: keyof typeof buckets = "header";
  for (const line of lines) {
    const normalized = line.toLowerCase().replace(/[:|_-]+$/, "").trim();
    const matchedSection = SECTION_HEADERS[normalized];
    if (matchedSection) {
      currentSection = matchedSection;
      continue;
    }
    buckets[currentSection].push(line);
  }

  // Parse experience entries
  const experience: ResumeContent["experience"] = [];
  let currentExp: ResumeContent["experience"][number] | null = null;

  for (const line of buckets.experience) {
    const isBullet = /^[•\-*▪◦]/.test(line);
    if (isBullet) {
      const cleanBullet = line.replace(/^[•\-*▪◦]\s*/, "").trim();
      if (!currentExp) {
        currentExp = {
          id: uid("exp"),
          role: "Experience Entry",
          company: "",
          location: "",
          startDate: "",
          endDate: "Present",
          bullets: [],
        };
        experience.push(currentExp);
      }
      if (cleanBullet) currentExp.bullets.push(cleanBullet);
      continue;
    }

    const dateMatch = line.match(DATE_RANGE_RE);
    if (dateMatch && currentExp && currentExp.bullets.length === 0 && !currentExp.startDate) {
      currentExp.startDate = dateMatch[1] ?? "";
      currentExp.endDate = dateMatch[2] ?? "Present";
      continue;
    }

    if (dateMatch || !currentExp || currentExp.bullets.length > 0) {
      const cleanTitle = line.replace(DATE_RANGE_RE, "").replace(/[|·•]+$/, "").trim();
      const [rolePart, companyPart] = cleanTitle.split(/\s*[|@–—]\s*/);
      currentExp = {
        id: uid("exp"),
        role: rolePart?.trim() || "Role",
        company: companyPart?.trim() || "",
        location: "",
        startDate: dateMatch?.[1] ?? "",
        endDate: dateMatch?.[2] ?? "Present",
        bullets: [],
      };
      experience.push(currentExp);
    } else if (!currentExp.company) {
      currentExp.company = line;
    }
  }

  // Parse education
  const education: ResumeContent["education"] = [];
  if (buckets.education.length > 0) {
    education.push({
      id: uid("edu"),
      degree: buckets.education[0] ?? "",
      institution: buckets.education[1] ?? "",
      location: "",
      graduationDate: buckets.education.join(" ").match(/\b(19|20)\d{2}\b/)?.[0] ?? "",
      details: buckets.education.slice(2).join(" "),
    });
  }

  // Parse skills
  const skills: ResumeContent["skills"] = [];
  if (buckets.skills.length > 0) {
    buckets.skills.forEach((line, idx) => {
      const colonIdx = line.indexOf(":");
      if (colonIdx > 0 && colonIdx < 32) {
        const category = line.slice(0, colonIdx).trim();
        const items = line
          .slice(colonIdx + 1)
          .split(/[,|•·]/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (items.length > 0) {
          skills.push({ id: uid("skill"), category, items });
        }
      } else {
        const items = line
          .split(/[,|•·]/)
          .map((s) => s.trim())
          .filter(Boolean);
        if (items.length > 0) {
          skills.push({ id: uid("skill"), category: idx === 0 ? "Core Skills" : "Additional", items });
        }
      }
    });
  }

  const baseTitle = fileName
    ? fileName.replace(/\.(pdf|docx|txt)$/i, "")
    : `${firstLine} — Uploaded Resume`;

  return {
    ...SAMPLE_RESUME,
    id: uid("resume"),
    title: baseTitle,
    contact: {
      fullName: firstLine,
      email,
      phone,
      location: "",
      linkedin,
      website,
    },
    summary: buckets.summary.join(" "),
    experience: experience.length > 0 ? experience : [],
    projects: [],
    education,
    skills,
    targetJobTitle: "",
    targetJobDescription: "",
  };
}
