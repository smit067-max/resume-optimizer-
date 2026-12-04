import { ExperienceLevel, ResumeContent } from "@/types/resume";

export interface BulletSuggestion {
  id: string;
  text: string;
  hasPlaceholders: boolean;
}

const VERB_BY_LEVEL: Record<ExperienceLevel, string[]> = {
  internship: ["Built", "Implemented", "Assisted", "Developed"],
  entry: ["Developed", "Built", "Tested", "Collaborated on"],
  associate: ["Delivered", "Engineered", "Optimized", "Maintained"],
  junior: ["Engineered", "Implemented", "Automated", "Improved"],
  mid_senior: ["Architected", "Led", "Optimized", "Scaled"],
  director: ["Directed", "Spearheaded", "Established", "Scaled"],
  executive: ["Transformed", "Championed", "Scaled", "Directed"],
};

const WEAK_OPENER_MAP: Array<[RegExp, string]> = [
  [/^helped\s+/i, "Collaborated to "],
  [/^worked on\s+/i, "Engineered "],
  [/^responsible for\s+/i, "Led "],
  [/^assisted\s+(?:with\s+)?/i, "Supported delivery of "],
  [/^handled\s+/i, "Managed "],
  [/^did\s+/i, "Executed "],
];

/**
 * Placeholder-first bullet generator (Phase 6 anti-hallucination design):
 * Never invents fake percentages, user counts, or team sizes. Uses [X%] / [N]
 * placeholders so the user fills in their real, verifiable impact.
 */
export function generateGroundedBullets(params: {
  jobTitle: string;
  experienceLevel: ExperienceLevel;
  skills: string[];
  missingKeyword?: string;
}): BulletSuggestion[] {
  const { jobTitle, experienceLevel, skills, missingKeyword } = params;
  const verbs = VERB_BY_LEVEL[experienceLevel] ?? VERB_BY_LEVEL.mid_senior;
  const primarySkills = missingKeyword
    ? [missingKeyword, ...skills.filter((s) => s.toLowerCase() !== missingKeyword.toLowerCase())]
    : skills.length > 0
      ? skills
      : ["core engineering workflows"];

  const s1 = primarySkills[0] ?? "modern web technologies";
  const s2 = primarySkills[1] ?? s1;
  const roleLabel = jobTitle.trim() || "Software Engineering";

  const templates = [
    `${verbs[0]} ${s1} capabilities for ${roleLabel} workflows, reducing manual effort by [X%] across [N] monthly users.`,
    `${verbs[1]} end-to-end features using ${s1} and ${s2}, improving system reliability to [99.X%] and cutting latency by [Xms].`,
    `${verbs[2]} automated testing and code review standards around ${s1}, decreasing production defects by [X%].`,
    `${verbs[3]} cross-functional delivery with Product and Design using ${s2}, accelerating release cadence by [X%].`,
  ];

  return templates.map((text, idx) => ({
    id: `gen-${idx}-${Date.now()}`,
    text,
    hasPlaceholders: /\[[^\]]+\]/.test(text),
  }));
}

/**
 * Grounded bullet rewriter: strengthens weak openers, strips personal pronouns,
 * optionally weaves in a missing JD keyword, and adds an editable [X%] metric
 * prompt only if no metric exists yet.
 */
export function rewriteBulletGrounded(params: {
  original: string;
  targetKeyword?: string;
}): string {
  let text = params.original.trim();
  if (!text) return text;

  // Strip personal pronouns
  text = text.replace(/\b(I|me|my|we|our)\b\s*/gi, "");

  // Upgrade weak openers
  for (const [re, replacement] of WEAK_OPENER_MAP) {
    if (re.test(text)) {
      text = text.replace(re, replacement);
      break;
    }
  }

  // Capitalize first letter
  text = text.charAt(0).toUpperCase() + text.slice(1);

  // Weave target keyword if provided and not already present
  if (
    params.targetKeyword &&
    !text.toLowerCase().includes(params.targetKeyword.toLowerCase())
  ) {
    text = text.replace(/\.$/, "") + ` leveraging ${params.targetKeyword}.`;
  }

  // Prompt for real metric if none exists
  const hasMetric = /(\d+%|\$[\d,]+|\d+\+|\b\d+(ms|s|x|k|m)\b)/i.test(text);
  if (!hasMetric) {
    text = text.replace(/\.$/, "") + `, improving [key outcome] by [X%].`;
  }

  return text;
}

export function optimizeSummaryForJd(
  resume: ResumeContent,
  missingKeywords: string[]
): string {
  const topSkills = [
    ...missingKeywords.slice(0, 2),
    ...resume.skills.flatMap((s) => s.items).slice(0, 3),
  ]
    .filter((v, i, arr) => arr.findIndex((x) => x.toLowerCase() === v.toLowerCase()) === i)
    .slice(0, 4);

  const role = resume.targetJobTitle.trim() || resume.experience[0]?.role || "Software Engineer";
  const skillsText = topSkills.length > 0 ? topSkills.join(", ") : "modern software architecture";

  return `${role} with [N+] years of experience delivering scalable solutions across ${skillsText}. Proven track record of improving [core metric] by [X%] and partnering cross-functionally to ship reliable, high-impact products.`;
}
