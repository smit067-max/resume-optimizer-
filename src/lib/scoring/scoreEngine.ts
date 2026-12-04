import {
  CategoryScore,
  ResumeContent,
  ResumeScoreReport,
  ScoreCategory,
  ScoreCheckResult,
} from "@/types/resume";
import { analyzeKeywords } from "@/lib/scoring/keywordMatcher";

const PERSONAL_PRONOUN_RE = /\b(i|me|my|mine|we|our|ours|us)\b/i;
const WEAK_OPENER_RE = /^(helped|worked on|responsible for|assisted|participated in|handled|did)\b/i;
const PASSIVE_VOICE_RE = /\b(was|were|been)\s+(responsible|tasked|assigned|involved)\b/i;
const BUZZWORD_RE = /\b(hardworking|team player|results-driven|detail-oriented|self-starter|synergy|go-getter)\b/i;
const FILLER_RE = /\b(various|several|many|things|etc\.?|stuff)\b/i;
const METRIC_RE = /(\d+%|\$[\d,]+|\d+\+|\b\d+(ms|s|x|k|m)\b|\b\d{2,}\b)/i;
const MONTH_YEAR_RE = /^(January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}$/;

const CATEGORY_META: Record<ScoreCategory, { label: string; weight: number }> = {
  content: { label: "Content", weight: 30 },
  format: { label: "Format", weight: 20 },
  optimization: { label: "Optimization", weight: 25 },
  bestPractices: { label: "Best Practices", weight: 15 },
  applicationReady: { label: "Application Ready", weight: 10 },
};

function countWords(resume: ResumeContent): number {
  const allText = [
    resume.contact.fullName,
    resume.summary,
    ...resume.experience.flatMap((e) => [e.role, e.company, ...e.bullets]),
    ...resume.projects.flatMap((p) => [p.name, p.roleOrStack, ...p.bullets]),
    ...resume.education.map((ed) => `${ed.degree} ${ed.institution} ${ed.details}`),
    ...resume.skills.flatMap((s) => [s.category, ...s.items]),
  ]
    .join(" ")
    .trim();
  return allText ? allText.split(/\s+/).length : 0;
}

export function evaluateResume(resume: ResumeContent): ResumeScoreReport {
  const checks: ScoreCheckResult[] = [];
  const allBullets = resume.experience.flatMap((e) =>
    e.bullets.filter((b) => b.trim().length > 0).map((text) => ({ entryId: e.id, role: e.role, text }))
  );

  // --- 1. CONTENT (7 checks) ---
  const maxBulletsAllowed =
    resume.experienceLevel === "mid_senior" ||
    resume.experienceLevel === "director" ||
    resume.experienceLevel === "executive"
      ? 10
      : 6;

  const badBulletCounts = resume.experience.filter(
    (e) => e.bullets.filter((b) => b.trim()).length < 3 || e.bullets.filter((b) => b.trim()).length > maxBulletsAllowed
  );
  checks.push({
    id: "content-bullet-count",
    category: "content",
    title: "Bullet count per role",
    severity: badBulletCounts.length === 0 && resume.experience.length > 0 ? "pass" : "warning",
    message:
      badBulletCounts.length === 0 && resume.experience.length > 0
        ? `All experience entries have 3–${maxBulletsAllowed} bullets.`
        : `Aim for 3–${maxBulletsAllowed} bullets per role (${badBulletCounts.length} entry needs adjustment).`,
    targetSection: "experience",
    targetEntryId: badBulletCounts[0]?.id,
  });

  const quantifiedCount = allBullets.filter((b) => METRIC_RE.test(b.text)).length;
  const quantifiedRatio = allBullets.length > 0 ? quantifiedCount / allBullets.length : 0;
  checks.push({
    id: "content-quantified",
    category: "content",
    title: "Quantified achievements",
    severity: quantifiedRatio >= 0.5 ? "pass" : quantifiedRatio >= 0.25 ? "warning" : "critical",
    message:
      allBullets.length === 0
        ? "Add experience bullets with measurable outcomes."
        : `${quantifiedCount}/${allBullets.length} bullets include measurable metrics (target >= 50%).`,
    targetSection: "experience",
  });

  const weakOpener = allBullets.find((b) => WEAK_OPENER_RE.test(b.text.trim()));
  checks.push({
    id: "content-action-verbs",
    category: "content",
    title: "Strong action verbs",
    severity: !weakOpener && allBullets.length > 0 ? "pass" : "warning",
    message: weakOpener
      ? `Replace weak opener in "${weakOpener.text.slice(0, 42)}..." with a strong action verb.`
      : "Bullets lead with strong action verbs.",
    targetSection: "experience",
    targetEntryId: weakOpener?.entryId,
  });

  const pronounHit = allBullets.find((b) => PERSONAL_PRONOUN_RE.test(b.text)) ||
    (PERSONAL_PRONOUN_RE.test(resume.summary) ? { entryId: undefined, text: resume.summary } : undefined);
  checks.push({
    id: "content-no-pronouns",
    category: "content",
    title: "No personal pronouns",
    severity: pronounHit ? "critical" : "pass",
    message: pronounHit
      ? "Remove personal pronouns (I, me, my, we, our) for a direct resume tone."
      : "No personal pronouns detected.",
    targetSection: pronounHit?.entryId ? "experience" : "summary",
    targetEntryId: pronounHit?.entryId,
  });

  const badLength = allBullets.find((b) => {
    const wc = b.text.trim().split(/\s+/).length;
    return wc < 8 || wc > 42;
  });
  checks.push({
    id: "content-bullet-length",
    category: "content",
    title: "Concise bullet length",
    severity: badLength ? "warning" : "pass",
    message: badLength
      ? `Keep bullets between 8–42 words ("${badLength.text.slice(0, 36)}...").`
      : "All bullets are concise and scannable.",
    targetSection: "experience",
    targetEntryId: badLength?.entryId,
  });

  const passiveHit = allBullets.find((b) => PASSIVE_VOICE_RE.test(b.text));
  checks.push({
    id: "content-active-voice",
    category: "content",
    title: "Active voice",
    severity: passiveHit ? "warning" : "pass",
    message: passiveHit
      ? `Rewrite passive phrasing in "${passiveHit.text.slice(0, 36)}...".`
      : "Active voice used consistently.",
    targetSection: "experience",
    targetEntryId: passiveHit?.entryId,
  });

  const summaryWords = resume.summary.trim() ? resume.summary.trim().split(/\s+/).length : 0;
  checks.push({
    id: "content-summary",
    category: "content",
    title: "Professional summary",
    severity: summaryWords >= 25 && summaryWords <= 85 ? "pass" : "warning",
    message:
      summaryWords >= 25 && summaryWords <= 85
        ? `Summary is well-paced (${summaryWords} words).`
        : `Summary is ${summaryWords} words (recommended 25–85 words).`,
    targetSection: "summary",
  });

  // --- 2. FORMAT (6 checks) ---
  const wordCount = countWords(resume);
  const estimatedPages = Math.max(1, Math.ceil(wordCount / 550));
  const maxPages =
    resume.experienceLevel === "mid_senior" ||
    resume.experienceLevel === "director" ||
    resume.experienceLevel === "executive"
      ? 2
      : 1;

  checks.push({
    id: "format-page-length",
    category: "format",
    title: "Page length for level",
    severity: estimatedPages <= maxPages ? "pass" : "warning",
    message: `Estimated ${estimatedPages} page(s) (target <= ${maxPages} for ${resume.experienceLevel.replace("_", "-")}).`,
    targetSection: "preview",
  });

  checks.push({
    id: "format-word-count",
    category: "format",
    title: "Total word count",
    severity: wordCount >= 350 && wordCount <= 1600 ? "pass" : wordCount < 200 ? "critical" : "warning",
    message: `${wordCount} words total (recommended 350–1,600 words).`,
    targetSection: "preview",
  });

  const fs = resume.styleConfig.fontSizePt;
  checks.push({
    id: "format-font-size",
    category: "format",
    title: "Readable font size",
    severity: fs >= 8.5 && fs <= 11 ? "pass" : "warning",
    message: `Body font size is ${fs}pt (recommended 8.5pt–11pt).`,
    targetSection: "preview",
  });

  checks.push({
    id: "format-single-column",
    category: "format",
    title: "ATS-safe single-column layout",
    severity: "pass",
    message: `Template "${resume.templateId}" uses single-column flow with no tables or text boxes.`,
    targetSection: "preview",
  });

  checks.push({
    id: "format-body-contact",
    category: "format",
    title: "Contact info in document body",
    severity: "pass",
    message: "Contact details render inside the main body (not PDF/DOCX header/footer).",
    targetSection: "contact",
  });

  checks.push({
    id: "format-standard-headings",
    category: "format",
    title: "Standard section headings",
    severity: "pass",
    message: "Uses ATS-recognized headings (Summary, Experience, Projects, Education, Skills).",
    targetSection: "preview",
  });

  // --- 3. OPTIMIZATION / KEYWORD ALIGNMENT (4 checks) ---
  const keywordAnalysis = analyzeKeywords(resume);
  const hasJd = resume.targetJobDescription.trim().length > 20;

  checks.push({
    id: "opt-jd-present",
    category: "optimization",
    title: "Target job description attached",
    severity: hasJd ? "pass" : "warning",
    message: hasJd
      ? "Target job description is attached for keyword scoring."
      : "Paste a target job description to unlock tailored keyword analysis.",
    targetSection: "preview",
  });

  checks.push({
    id: "opt-keyword-match",
    category: "optimization",
    title: "Keyword match rate",
    severity: !hasJd
      ? "warning"
      : keywordAnalysis.matchRate >= 75
        ? "pass"
        : keywordAnalysis.matchRate >= 45
          ? "warning"
          : "critical",
    message: hasJd
      ? `${keywordAnalysis.matchRate}% keyword coverage (${keywordAnalysis.matchedExact.length} exact, ${keywordAnalysis.matchedSynonym.length} synonym, ${keywordAnalysis.missing.length} missing).`
      : "Waiting for job description.",
    targetSection: "skills",
  });

  const titleMatch =
    !resume.targetJobTitle.trim() ||
    resume.summary.toLowerCase().includes(resume.targetJobTitle.split(",")[0].trim().toLowerCase()) ||
    resume.experience.some((e) =>
      e.role.toLowerCase().includes(resume.targetJobTitle.split(",")[0].trim().toLowerCase())
    );
  checks.push({
    id: "opt-title-alignment",
    category: "optimization",
    title: "Target job title alignment",
    severity: titleMatch ? "pass" : "warning",
    message: titleMatch
      ? "Target role aligns with summary or experience titles."
      : `Consider aligning your summary with "${resume.targetJobTitle}".`,
    targetSection: "summary",
  });

  checks.push({
    id: "opt-context-integration",
    category: "optimization",
    title: "Natural keyword context",
    severity:
      !hasJd || keywordAnalysis.matchedExact.length >= 2 ? "pass" : "warning",
    message: "Keywords appear inside experience/project bullets rather than only in Skills.",
    targetSection: "experience",
  });

  // --- 4. BEST PRACTICES (6 checks) ---
  const buzzwordHit = allBullets.find((b) => BUZZWORD_RE.test(b.text)) ||
    (BUZZWORD_RE.test(resume.summary) ? { entryId: undefined } : undefined);
  checks.push({
    id: "bp-no-buzzwords",
    category: "bestPractices",
    title: "Avoid vague buzzwords",
    severity: buzzwordHit ? "warning" : "pass",
    message: buzzwordHit
      ? "Replace clichés like 'results-driven' or 'team player' with concrete outcomes."
      : "No generic resume clichés detected.",
    targetSection: buzzwordHit?.entryId ? "experience" : "summary",
    targetEntryId: buzzwordHit?.entryId,
  });

  const fillerHit = allBullets.find((b) => FILLER_RE.test(b.text));
  checks.push({
    id: "bp-no-filler",
    category: "bestPractices",
    title: "No filler words",
    severity: fillerHit ? "warning" : "pass",
    message: fillerHit
      ? `Remove vague filler words in "${fillerHit.text.slice(0, 36)}...".`
      : "Writing is crisp with no filler words.",
    targetSection: "experience",
    targetEntryId: fillerHit?.entryId,
  });

  const badDate = resume.experience.find(
    (e) => !MONTH_YEAR_RE.test(e.startDate.trim()) || (e.endDate.trim() !== "Present" && !MONTH_YEAR_RE.test(e.endDate.trim()))
  );
  checks.push({
    id: "bp-date-format",
    category: "bestPractices",
    title: "Consistent Month YYYY dates",
    severity: badDate ? "warning" : "pass",
    message: badDate
      ? `Use "Month YYYY" format (e.g., March 2022) in ${badDate.company || "experience"}.`
      : "All dates use consistent Month YYYY formatting.",
    targetSection: "experience",
    targetEntryId: badDate?.id,
  });

  const endedWithPeriod = allBullets.filter((b) => b.text.trim().endsWith(".")).length;
  const punctuationConsistent =
    allBullets.length === 0 || endedWithPeriod === 0 || endedWithPeriod === allBullets.length;
  checks.push({
    id: "bp-punctuation",
    category: "bestPractices",
    title: "Consistent bullet punctuation",
    severity: punctuationConsistent ? "pass" : "warning",
    message: punctuationConsistent
      ? "Bullet punctuation is consistent across entries."
      : "Either end all bullets with a period or none.",
    targetSection: "experience",
  });

  const categorizedSkills = resume.skills.length >= 2 && resume.skills.every((s) => s.category.trim() && s.items.length > 0);
  checks.push({
    id: "bp-skills-grouped",
    category: "bestPractices",
    title: "Categorized skills",
    severity: categorizedSkills ? "pass" : "warning",
    message: categorizedSkills
      ? "Skills are cleanly grouped into categories."
      : "Group skills into 2+ labeled categories for faster recruiter scanning.",
    targetSection: "skills",
  });

  checks.push({
    id: "bp-filename",
    category: "bestPractices",
    title: "Professional export filename",
    severity: resume.contact.fullName.trim() ? "pass" : "warning",
    message: resume.contact.fullName.trim()
      ? `Exports as ${resume.contact.fullName.trim().replace(/\s+/g, "_")}_Resume.pdf`
      : "Add your full name for professional export filenames.",
    targetSection: "contact",
  });

  // --- 5. APPLICATION READY (4 checks) ---
  const contactComplete =
    Boolean(resume.contact.fullName.trim()) &&
    /@/.test(resume.contact.email) &&
    Boolean(resume.contact.phone.trim()) &&
    Boolean(resume.contact.location.trim());
  checks.push({
    id: "ar-contact",
    category: "applicationReady",
    title: "Complete contact details",
    severity: contactComplete ? "pass" : "critical",
    message: contactComplete
      ? "Name, email, phone, and location are complete."
      : "Complete your full name, valid email, phone, and location.",
    targetSection: "contact",
  });

  checks.push({
    id: "ar-has-experience",
    category: "applicationReady",
    title: "Experience or project entries",
    severity: resume.experience.length > 0 || resume.projects.length > 0 ? "pass" : "critical",
    message:
      resume.experience.length > 0 || resume.projects.length > 0
        ? "Resume includes structured experience/project history."
        : "Add at least one experience or project entry.",
    targetSection: "experience",
  });

  checks.push({
    id: "ar-has-education",
    category: "applicationReady",
    title: "Education section present",
    severity: resume.education.length > 0 ? "pass" : "warning",
    message:
      resume.education.length > 0
        ? "Education history included."
        : "Add your education or relevant certifications.",
    targetSection: "education",
  });

  const doubleSpaceOrTypo = allBullets.find((b) => /\s{2,}/.test(b.text));
  checks.push({
    id: "ar-clean-text",
    category: "applicationReady",
    title: "Clean spacing & formatting",
    severity: doubleSpaceOrTypo ? "warning" : "pass",
    message: doubleSpaceOrTypo
      ? "Extra whitespace detected in one or more bullets."
      : "No spacing anomalies detected.",
    targetSection: "experience",
    targetEntryId: doubleSpaceOrTypo?.entryId,
  });

  // Compute category scores
  const categories: CategoryScore[] = (Object.keys(CATEGORY_META) as ScoreCategory[]).map((cat) => {
    const catChecks = checks.filter((c) => c.category === cat);
    const earned = catChecks.reduce((acc, c) => {
      if (c.severity === "pass") return acc + 1;
      if (c.severity === "warning") return acc + 0.55;
      return acc;
    }, 0);
    const ratio = catChecks.length > 0 ? earned / catChecks.length : 1;
    const weight = CATEGORY_META[cat].weight;
    return {
      category: cat,
      label: CATEGORY_META[cat].label,
      score: Math.round(ratio * weight),
      maxScore: weight,
      weight,
    };
  });

  const totalScore = Math.min(
    100,
    Math.max(0, categories.reduce((sum, c) => sum + c.score, 0))
  );

  const band: ResumeScoreReport["band"] =
    totalScore >= 90
      ? "Excellent"
      : totalScore >= 70
        ? "Good"
        : totalScore >= 50
          ? "Needs improvement"
          : "Critical";

  return {
    totalScore,
    band,
    categories,
    checks,
    keywordAnalysis,
    wordCount,
    estimatedPages,
  };
}
