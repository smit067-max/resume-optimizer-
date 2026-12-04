import { describe, expect, it } from "vitest";
import { SAMPLE_RESUME } from "@/lib/sampleResume";
import { evaluateResume } from "@/lib/scoring/scoreEngine";
import { analyzeKeywords } from "@/lib/scoring/keywordMatcher";
import {
  generateGroundedBullets,
  rewriteBulletGrounded,
} from "@/lib/ai/bulletGenerator";
import { parseResumeFromText } from "@/lib/parser/resumeTextParser";
import {
  buildResumeFromScratch,
  rankBulletsByJd,
} from "@/lib/generator/hybridResumeEngine";

describe("Resume Scoring Engine (27 checks)", () => {
  it("scores the well-formed sample resume highly", () => {
    const report = evaluateResume(SAMPLE_RESUME);
    expect(report.checks).toHaveLength(27);
    expect(report.totalScore).toBeGreaterThanOrEqual(80);
    expect(report.categories).toHaveLength(5);
  });

  it("flags personal pronouns as critical", () => {
    const withPronoun = {
      ...SAMPLE_RESUME,
      summary: "I am a software engineer who built my own apps.",
    };
    const report = evaluateResume(withPronoun);
    const pronounCheck = report.checks.find((c) => c.id === "content-no-pronouns");
    expect(pronounCheck?.severity).toBe("critical");
  });

  it("detects exact, synonym, and missing keywords from JD", () => {
    const analysis = analyzeKeywords(SAMPLE_RESUME);
    expect(analysis.matchedExact).toContain("react");
    expect(analysis.matchedExact).toContain("typescript");
    expect(analysis.missing).toContain("kubernetes");
    expect(analysis.matchRate).toBeGreaterThan(50);
  });

  it("extracts keywords across non-frontend/analytics JDs too", () => {
    const analyticsResume = {
      ...SAMPLE_RESUME,
      targetJobTitle: "Senior Data Analyst",
      targetJobDescription:
        "Seeking a Senior Data Analyst with Tableau, BigQuery, SQL, dbt, Snowflake, and Stakeholder Management experience.",
    };
    const analysis = analyzeKeywords(analyticsResume);
    const allFound = [...analysis.matchedExact, ...analysis.missing].map((s) => s.toLowerCase());
    expect(allFound).toContain("tableau");
    expect(allFound).toContain("bigquery");
    expect(allFound).toContain("snowflake");
    expect(allFound).toContain("dbt");
  });

  it("generates placeholder-first bullets without fabricating metrics", () => {
    const bullets = generateGroundedBullets({
      jobTitle: "Senior Software Engineer",
      experienceLevel: "mid_senior",
      skills: ["React", "TypeScript"],
      missingKeyword: "Kubernetes",
    });
    expect(bullets).toHaveLength(4);
    expect(bullets[0].text).toContain("Kubernetes");
    expect(bullets[0].hasPlaceholders).toBe(true);
    expect(bullets[0].text).toMatch(/\[[^\]]+\]/);
  });

  it("rewrites weak bullets with strong verbs and [X%] placeholder", () => {
    const rewritten = rewriteBulletGrounded({
      original: "I helped build backend services",
      targetKeyword: "Docker",
    });
    expect(rewritten).not.toMatch(/\bI\b/);
    expect(rewritten).toContain("Docker");
    expect(rewritten).toContain("[X%]");
  });

  it("parses uploaded plain text into structured resume sections", () => {
    const sampleTxt = `Jane Doe
jane.doe@example.com | (415) 555-1234 | linkedin.com/in/janedoe

Summary
Staff Engineer with 8 years in distributed systems.

Experience
Staff Engineer | Acme Corp
March 2021 - Present
- Built distributed job queues handling 10M+ daily events.

Skills
Languages: Go, TypeScript, Python`;

    const parsed = parseResumeFromText(sampleTxt, "jane_resume.txt");
    expect(parsed.contact.fullName).toBe("Jane Doe");
    expect(parsed.contact.email).toBe("jane.doe@example.com");
    expect(parsed.experience).toHaveLength(1);
    expect(parsed.experience[0].bullets[0]).toContain("distributed job queues");
    expect(parsed.skills[0].items).toContain("Go");
  });

  it("builds a complete ATS-safe resume from scratch using Hybrid Engine", () => {
    const built = buildResumeFromScratch({
      fullName: "Sam Patel",
      targetRole: "Data Analyst",
      experienceLevel: "mid_senior",
      skills: ["SQL", "Tableau", "Python"],
      jobDescription: "Looking for Data Analyst with Snowflake, dbt, and BigQuery.",
    });
    expect(built.contact.fullName).toBe("Sam Patel");
    expect(built.experience[0].bullets).toHaveLength(4);
    expect(built.skills.flatMap((s) => s.items)).toContain("Tableau");
    const bullets = rankBulletsByJd({
      role: "Data Analyst",
      jobDescription: "Tableau and SQL dashboards",
      skills: ["Tableau", "SQL"],
      experienceLevel: "mid_senior",
    });
    expect(bullets[0]).toContain("Tableau");
  });
});
