import { ExperienceLevel, ResumeContent, SkillGroup } from "@/types/resume";
import { SAMPLE_RESUME } from "@/lib/sampleResume";
import { extractJdKeywords } from "@/lib/scoring/keywordMatcher";

export interface CorpusBullet {
  id: string;
  domain: string;
  tags: string[];
  template: string;
}

const BULLET_CORPUS: CorpusBullet[] = [
  // Software / Frontend / Fullstack
  {
    id: "sw-1",
    domain: "software",
    tags: ["react", "typescript", "next.js", "frontend", "web performance", "ui"],
    template:
      "Architected modular {skill1} and {skill2} interfaces for {role} workflows, reducing bundle size by [X%] and improving Core Web Vitals.",
  },
  {
    id: "sw-2",
    domain: "software",
    tags: ["node.js", "api", "restful apis", "graphql", "backend", "microservices"],
    template:
      "Engineered scalable {skill1} services and APIs supporting [N+] daily requests with [99.X%] uptime and p95 latency under [Xms].",
  },
  {
    id: "sw-3",
    domain: "software",
    tags: ["playwright", "vitest", "jest", "automated testing", "ci/cd", "quality"],
    template:
      "Established automated {skill1} testing and CI/CD quality gates, cutting production regressions by [X%] across [N] releases.",
  },
  {
    id: "sw-4",
    domain: "software",
    tags: ["docker", "kubernetes", "aws", "gcp", "terraform", "devops", "cloud"],
    template:
      "Containerized and automated deployments using {skill1} and {skill2}, reducing release cycle time by [X%].",
  },
  {
    id: "sw-5",
    domain: "software",
    tags: ["postgresql", "sql", "redis", "mongodb", "database", "caching"],
    template:
      "Optimized {skill1} queries and caching layers, reducing database read latency by [X%] under peak load.",
  },
  // Data / Analytics / ML
  {
    id: "da-1",
    domain: "data",
    tags: ["sql", "tableau", "power bi", "looker", "analytics", "kpi", "dashboard"],
    template:
      "Built executive {skill1} and {skill2} dashboards tracking [N] core KPIs, saving stakeholders [X] hours per week.",
  },
  {
    id: "da-2",
    domain: "data",
    tags: ["python", "dbt", "snowflake", "bigquery", "etl", "data pipelines"],
    template:
      "Designed automated {skill1} and {skill2} data pipelines processing [N+] daily records with [99.X%] data freshness.",
  },
  {
    id: "da-3",
    domain: "data",
    tags: ["a/b testing", "experimentation", "statistics", "machine learning", "pytorch"],
    template:
      "Led {skill1} experiments across [N+] users, uncovering insights that lifted conversion by [X%].",
  },
  // Product / Design / Business
  {
    id: "pm-1",
    domain: "product",
    tags: ["product management", "product roadmap", "agile", "scrum", "jira", "stakeholder management"],
    template:
      "Owned the {role} roadmap across [N] cross-functional squads, delivering [X] high-impact launches on schedule.",
  },
  {
    id: "pm-2",
    domain: "product",
    tags: ["user research", "figma", "ux", "ui", "design systems", "accessibility"],
    template:
      "Conducted [N+] user interviews and redesigned core flows in {skill1}, increasing task completion by [X%].",
  },
  {
    id: "biz-1",
    domain: "business",
    tags: ["crm", "salesforce", "hubspot", "seo", "sem", "b2b", "saas", "go-to-market"],
    template:
      "Executed {skill1} lifecycle campaigns and pipeline optimization, growing qualified leads by [X%] in [N] quarters.",
  },
];

const LEVEL_VERB_PREFIX: Record<ExperienceLevel, string> = {
  internship: "Built",
  entry: "Developed",
  associate: "Delivered",
  junior: "Engineered",
  mid_senior: "Architected",
  director: "Directed",
  executive: "Spearheaded",
};

const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 8)}`;

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9.+#/-]+/)
      .filter((t) => t.length >= 2)
  );
}

/**
 * Deterministic BM25/overlap-style ranker that scores corpus bullets against
 * target role, job description keywords, and candidate skills.
 */
export function rankBulletsByJd(params: {
  role: string;
  jobDescription: string;
  skills: string[];
  experienceLevel: ExperienceLevel;
  limit?: number;
}): string[] {
  const { role, jobDescription, skills, experienceLevel, limit = 4 } = params;
  const jdKeywords = extractJdKeywords(jobDescription).map((k) => k.toLowerCase());
  const queryTokens = new Set<string>([
    ...tokenize(role),
    ...tokenize(jobDescription),
    ...skills.map((s) => s.toLowerCase()),
    ...jdKeywords,
  ]);

  const scored = BULLET_CORPUS.map((entry) => {
    let score = 0;
    for (const tag of entry.tags) {
      if (queryTokens.has(tag)) score += 3;
      if (jdKeywords.includes(tag)) score += 4;
      if (skills.some((s) => s.toLowerCase() === tag)) score += 3;
    }
    if (role.toLowerCase().includes(entry.domain)) score += 2;
    return { entry, score };
  })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  const s1 = skills[0] || jdKeywords[0] || "modern tooling";
  const s2 = skills[1] || jdKeywords[1] || s1;
  const levelVerb = LEVEL_VERB_PREFIX[experienceLevel] ?? "Architected";

  return scored.map(({ entry }, idx) => {
    const primary = skills[idx % Math.max(1, skills.length)] || s1;
    const secondary = skills[(idx + 1) % Math.max(1, skills.length)] || s2;
    let text = entry.template
      .replace(/\{skill1\}/g, primary)
      .replace(/\{skill2\}/g, secondary)
      .replace(/\{role\}/g, role.trim() || "core product");

    if (idx === 0) {
      text = text.replace(/^[A-Z][a-z]+/, levelVerb);
    }
    return text;
  });
}

export function buildResumeFromScratch(params: {
  fullName: string;
  email?: string;
  location?: string;
  targetRole: string;
  companyName?: string;
  experienceLevel: ExperienceLevel;
  skills: string[];
  jobDescription?: string;
}): ResumeContent {
  const cleanSkills = params.skills.map((s) => s.trim()).filter(Boolean);
  const jdKeywords = params.jobDescription ? extractJdKeywords(params.jobDescription) : [];
  const mergedSkills = Array.from(new Set([...cleanSkills, ...jdKeywords.slice(0, 4)]));

  const bullets = rankBulletsByJd({
    role: params.targetRole,
    jobDescription: params.jobDescription || "",
    skills: mergedSkills,
    experienceLevel: params.experienceLevel,
    limit: 4,
  });

  const skillGroups: SkillGroup[] = [
    {
      id: uid("skill"),
      category: "Core Skills",
      items: mergedSkills.slice(0, 6),
    },
    ...(mergedSkills.length > 6
      ? [
          {
            id: uid("skill"),
            category: "Tools & Platforms",
            items: mergedSkills.slice(6, 12),
          },
        ]
      : []),
  ];

  const top3 = mergedSkills.slice(0, 3).join(", ") || "modern workflows";
  const summary = `${params.targetRole || "Professional"} with [N+] years of experience specializing in ${top3}. Proven track record of delivering measurable outcomes, improving [key metric] by [X%], and collaborating across teams.`;

  return {
    ...SAMPLE_RESUME,
    id: uid("resume"),
    title: `${params.targetRole || "Custom"} — Hybrid Draft`,
    experienceLevel: params.experienceLevel,
    contact: {
      fullName: params.fullName.trim() || "Your Name",
      email: params.email?.trim() || "you@example.com",
      phone: "(555) 000-0000",
      location: params.location?.trim() || "Remote",
      linkedin: "",
      website: "",
    },
    summary,
    experience: [
      {
        id: uid("exp"),
        role: params.targetRole.trim() || "Specialist",
        company: params.companyName?.trim() || "Current / Recent Company",
        location: params.location?.trim() || "Remote",
        startDate: "January 2023",
        endDate: "Present",
        bullets,
      },
    ],
    projects: [],
    education: [
      {
        id: uid("edu"),
        degree: "B.S. in Relevant Field",
        institution: "University Name",
        location: "",
        graduationDate: "May 2022",
        details: "",
      },
    ],
    skills: skillGroups,
    targetJobTitle: params.targetRole.trim(),
    targetJobDescription: params.jobDescription?.trim() || "",
  };
}
