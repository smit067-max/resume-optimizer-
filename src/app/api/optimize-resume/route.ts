import { NextRequest, NextResponse } from "next/server";
import { ResumeContent } from "@/types/resume";
import {
  optimizeSummaryForJd,
  rewriteBulletGrounded,
} from "@/lib/ai/bulletGenerator";

export const runtime = "nodejs";

interface BulletOptimizationItem {
  expId: string;
  bulletIndex: number;
  original: string;
  optimized: string;
  reason: string;
}

interface GeminiOptimizePayload {
  optimizedSummary: string;
  bulletOptimizations: Array<{
    expId: string;
    bulletIndex: number;
    optimized: string;
    reason: string;
  }>;
}

async function callGemini(
  apiKey: string,
  resume: ResumeContent,
  missingKeywords: string[]
): Promise<GeminiOptimizePayload> {
  const prompt = `You are an expert ATS Resume Optimizer.
Optimize the candidate's summary and experience bullet points for the target role and job description below.

RULES:
1. NEVER invent or fabricate numbers, percentages, team sizes, or user counts. If a bullet lacks a metric, use a bracketed placeholder like [X%] or [N] so the user can fill in their real figure.
2. Lead every bullet with a strong action verb. Remove personal pronouns (I, me, my, we, our).
3. Naturally weave in relevant missing keywords where truthful to the experience: ${missingKeywords.join(", ") || "None"}.
4. Return ONLY valid JSON matching this exact schema:
{
  "optimizedSummary": "string (2-3 sentences, 35-75 words)",
  "bulletOptimizations": [
    { "expId": "string", "bulletIndex": 0, "optimized": "string", "reason": "string (short 3-6 word reason)" }
  ]
}

TARGET ROLE: ${resume.targetJobTitle || "Not specified"}
TARGET JOB DESCRIPTION:
${resume.targetJobDescription || "Not specified"}

CURRENT SUMMARY:
${resume.summary}

EXPERIENCE:
${JSON.stringify(
  resume.experience.map((e) => ({
    expId: e.id,
    role: e.role,
    company: e.company,
    bullets: e.bullets.map((b, idx) => ({ bulletIndex: idx, text: b })),
  }))
)}`;

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey
  )}`;

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.3,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    throw new Error(`Gemini API returned status ${response.status}`);
  }

  const data = await response.json();
  const rawText: string =
    data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";

  if (!rawText) {
    throw new Error("Empty response from Gemini API");
  }

  return JSON.parse(rawText) as GeminiOptimizePayload;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      resume?: ResumeContent;
      missingKeywords?: string[];
    };

    if (!body?.resume) {
      return NextResponse.json({ error: "Missing resume payload." }, { status: 400 });
    }

    const { resume, missingKeywords = [] } = body;
    const keys = [
      process.env.GEMINI_API_KEY,
      process.env.GEMINI_API_KEY_BACKUP,
    ].filter((k): k is string => Boolean(k && k.trim()));

    let geminiResult: GeminiOptimizePayload | null = null;
    let lastError = "";

    for (const key of keys) {
      try {
        geminiResult = await callGemini(key.trim(), resume, missingKeywords);
        break;
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Gemini request failed";
      }
    }

    if (geminiResult && geminiResult.optimizedSummary) {
      const mappedBullets: BulletOptimizationItem[] = [];
      for (const exp of resume.experience) {
        exp.bullets.forEach((orig, idx) => {
          const match = geminiResult?.bulletOptimizations?.find(
            (b) => b.expId === exp.id && b.bulletIndex === idx
          );
          mappedBullets.push({
            expId: exp.id,
            bulletIndex: idx,
            original: orig,
            optimized: match?.optimized || orig,
            reason: match?.reason || "ATS & impact polish",
          });
        });
      }

      return NextResponse.json({
        source: "gemini",
        optimizedSummary: geminiResult.optimizedSummary,
        bulletOptimizations: mappedBullets,
      });
    }

    // Deterministic grounded fallback if API keys are missing or rejected
    const fallbackSummary = optimizeSummaryForJd(resume, missingKeywords);
    let kwIdx = 0;
    const fallbackBullets: BulletOptimizationItem[] = resume.experience.flatMap((exp) =>
      exp.bullets.map((orig, idx) => {
        const kw = missingKeywords[kwIdx];
        if (kw) kwIdx += 1;
        return {
          expId: exp.id,
          bulletIndex: idx,
          original: orig,
          optimized: rewriteBulletGrounded({ original: orig, targetKeyword: kw }),
          reason: kw ? `Weave "${kw}" & sharpen` : "Action verb & metric check",
        };
      })
    );

    return NextResponse.json({
      source: "fallback",
      warning: lastError || "Used grounded offline optimizer.",
      optimizedSummary: fallbackSummary,
      bulletOptimizations: fallbackBullets,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Optimization failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
