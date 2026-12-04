import { KeywordAnalysis, ResumeContent } from "@/types/resume";

const STOP_WORDS = new Set([
  "and", "the", "for", "with", "you", "your", "are", "our", "this", "that", "from",
  "have", "will", "years", "year", "experience", "strong", "ability", "work", "working",
  "team", "teams", "role", "looking", "build", "building", "skills", "required",
  "preferred", "nice", "plus", "using", "across", "within", "into", "about", "more",
  "who", "what", "when", "where", "how", "can", "may", "must", "should", "would",
  "including", "such", "well", "high", "new", "all", "any", "other", "both", "each",
  "company", "position", "job", "description", "responsibilities", "requirements",
  "qualifications", "benefits", "salary", "full-time", "part-time", "remote", "hybrid",
  "onsite", "equal", "opportunity", "employer", "please", "apply", "candidate",
  "candidates", "seeking", "join", "help", "make", "take", "able", "also", "ensure",
  "develop", "developing", "manage", "managing", "support", "supporting", "drive",
  "create", "creating", "collaborate", "collaborating", "proven", "excellent", "good",
  "great", "deep", "solid", "demonstrated", "track", "record", "degree", "bachelor",
  "master", "related", "field", "equivalent", "minimum", "bonus", "competitive",
]);

const SYNONYM_GROUPS: string[][] = [
  ["react", "reactjs", "react.js"],
  ["next.js", "nextjs"],
  ["node.js", "nodejs"],
  ["typescript", "ts"],
  ["javascript", "js", "es6"],
  ["kubernetes", "k8s"],
  ["postgresql", "postgres"],
  ["ci/cd", "continuous integration", "continuous delivery"],
  ["graphql", "gql"],
  ["tailwindcss", "tailwind css", "tailwind"],
  ["aws", "amazon web services"],
  ["gcp", "google cloud", "google cloud platform"],
  ["azure", "microsoft azure"],
  ["web performance", "core web vitals"],
  ["state management", "zustand", "redux", "tanstack query"],
  ["automated testing", "playwright", "vitest", "jest", "cypress", "selenium"],
  ["design systems", "design system", "ui architecture"],
  ["restful apis", "rest api", "rest apis", "restful"],
  ["machine learning", "ml"],
  ["artificial intelligence", "ai", "genai", "generative ai"],
  ["a/b testing", "ab testing", "experimentation"],
  ["power bi", "powerbi"],
  ["crm", "salesforce", "hubspot"],
];

const CURATED_TERMS = [
  // Engineering & Cloud
  "react", "typescript", "javascript", "next.js", "node.js", "graphql", "docker",
  "kubernetes", "ci/cd", "playwright", "vitest", "jest", "cypress", "tailwind css",
  "postgresql", "mysql", "mongodb", "redis", "aws", "gcp", "azure", "terraform",
  "python", "go", "rust", "java", "c++", "c#", "sql", "nosql", "html5", "css3",
  "web performance", "core web vitals", "state management", "design systems",
  "automated testing", "restful apis", "microservices", "accessibility", "git", "linux",
  // Data, AI & Analytics
  "machine learning", "deep learning", "nlp", "llm", "rag", "pytorch", "tensorflow",
  "pandas", "spark", "airflow", "dbt", "snowflake", "bigquery", "tableau", "power bi",
  "looker", "excel", "etl", "data pipelines", "a/b testing", "statistics",
  // Product, Design & Business
  "product management", "product roadmap", "agile", "scrum", "kanban", "jira",
  "confluence", "figma", "sketch", "user research", "ux", "ui", "stakeholder management",
  "cross-functional", "kpi", "okrs", "saas", "b2b", "b2c", "go-to-market",
  "seo", "sem", "crm", "salesforce", "hubspot", "hubspot", "financial modeling",
  "project management", "sprint planning", "user stories",
];

function resumePlainText(resume: ResumeContent): string {
  const parts: string[] = [
    resume.summary,
    resume.targetJobTitle,
    ...resume.experience.flatMap((e) => [e.role, e.company, ...e.bullets]),
    ...resume.projects.flatMap((p) => [p.name, p.roleOrStack, ...p.bullets]),
    ...resume.skills.flatMap((s) => [s.category, ...s.items]),
    ...resume.education.map((ed) => `${ed.degree} ${ed.institution} ${ed.details}`),
  ];
  return parts.join(" ").toLowerCase();
}

export function extractJdKeywords(jdText: string): string[] {
  const lower = jdText.toLowerCase();
  const found = new Map<string, string>(); // lower -> display

  // 1. Match curated multi-word & single-word terms across all domains
  for (const term of CURATED_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (regex.test(lower)) {
      found.set(term, term);
    }
  }

  // 2. Extract domain-specific capitalized terms, acronyms, and tech tokens directly from JD
  const rawTokens = jdText.match(/\b[A-Za-z][A-Za-z0-9.+#/-]{1,28}\b/g) ?? [];
  for (const raw of rawTokens) {
    const clean = raw.replace(/[.,;:!?]+$/, "");
    const cleanLower = clean.toLowerCase();
    if (STOP_WORDS.has(cleanLower) || cleanLower.length < 2) continue;

    const isAcronym = /^[A-Z0-9]{2,8}$/.test(clean);
    const hasTechPunct = /[.#+/]/.test(clean);
    const isPascalOrCamel = /^[A-Z][a-z]+[A-Z][A-Za-z0-9]*$/.test(clean);
    const isCapitalizedTool =
      /^[A-Z][a-zA-Z0-9]{2,}$/.test(clean) &&
      !jdText.startsWith(clean) &&
      !/\.\s+$/.test(jdText.slice(0, Math.max(0, jdText.indexOf(clean))));

    if ((isAcronym || hasTechPunct || isPascalOrCamel || isCapitalizedTool) && !found.has(cleanLower)) {
      found.set(cleanLower, clean);
    }
    if (found.size >= 24) break;
  }

  return Array.from(found.values());
}

export function analyzeKeywords(resume: ResumeContent): KeywordAnalysis {
  const jdText = resume.targetJobDescription.trim();
  if (!jdText) {
    return { matchedExact: [], matchedSynonym: [], missing: [], matchRate: 100 };
  }

  const keywords = extractJdKeywords(jdText);
  if (keywords.length === 0) {
    return { matchedExact: [], matchedSynonym: [], missing: [], matchRate: 100 };
  }

  const text = resumePlainText(resume);
  const matchedExact: string[] = [];
  const matchedSynonym: Array<{ jdTerm: string; resumeTerm: string }> = [];
  const missing: string[] = [];

  for (const kw of keywords) {
    const kwLower = kw.toLowerCase();
    const escaped = kwLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exactRegex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (exactRegex.test(text)) {
      matchedExact.push(kw);
      continue;
    }

    const group = SYNONYM_GROUPS.find((g) => g.includes(kwLower));
    const synMatch = group?.find((alt) => {
      const altEsc = alt.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      return new RegExp(`(^|[^a-z0-9])${altEsc}([^a-z0-9]|$)`, "i").test(text);
    });

    if (synMatch) {
      matchedSynonym.push({ jdTerm: kw, resumeTerm: synMatch });
    } else {
      missing.push(kw);
    }
  }

  const covered = matchedExact.length + matchedSynonym.length * 0.75;
  const matchRate = Math.round((covered / keywords.length) * 100);

  return { matchedExact, matchedSynonym, missing, matchRate };
}
