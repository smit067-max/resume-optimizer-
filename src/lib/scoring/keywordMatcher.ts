import { KeywordAnalysis, ResumeContent } from "@/types/resume";

const STOP_WORDS = new Set([
  "and", "the", "for", "with", "you", "your", "are", "our", "this", "that", "from",
  "have", "will", "years", "year", "experience", "strong", "ability", "work", "working",
  "team", "teams", "role", "looking", "build", "building", "skills", "required",
  "preferred", "nice", "plus", "using", "across", "within", "into", "about", "more",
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
  ["web performance", "core web vitals"],
  ["state management", "zustand", "redux", "tanstack query"],
  ["automated testing", "playwright", "vitest", "jest", "cypress"],
  ["design systems", "design system", "ui architecture"],
  ["restful apis", "rest api", "rest apis", "restful"],
];

const CURATED_TECH_TERMS = [
  "react", "typescript", "javascript", "next.js", "node.js", "graphql", "docker",
  "kubernetes", "ci/cd", "playwright", "vitest", "jest", "tailwind css", "postgresql",
  "redis", "aws", "gcp", "python", "go", "rust", "java", "sql", "html5", "css3",
  "web performance", "core web vitals", "state management", "design systems",
  "automated testing", "restful apis", "microservices", "accessibility", "figma",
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
  const found = new Set<string>();

  for (const term of CURATED_TECH_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (regex.test(lower)) {
      found.add(term);
    }
  }

  // Also pick capitalized or hyphenated technical tokens not in stop words
  const tokens = jdText.match(/\b[A-Za-z][A-Za-z0-9.+#/-]{2,}\b/g) ?? [];
  for (const raw of tokens) {
    const clean = raw.toLowerCase().replace(/[.,;:]+$/, "");
    if (
      !STOP_WORDS.has(clean) &&
      clean.length >= 3 &&
      (/[A-Z]/.test(raw[0]) || /[.#+/]/.test(raw)) &&
      found.size < 18
    ) {
      if (CURATED_TECH_TERMS.includes(clean)) {
        found.add(clean);
      }
    }
  }

  return Array.from(found);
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
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const exactRegex = new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, "i");
    if (exactRegex.test(text)) {
      matchedExact.push(kw);
      continue;
    }

    const group = SYNONYM_GROUPS.find((g) => g.includes(kw));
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
