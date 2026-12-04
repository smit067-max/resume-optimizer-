import { NextRequest, NextResponse } from "next/server";
import { ResumeContent } from "@/types/resume";
import {
  optimizeSummaryForJd,
  rewriteBulletGrounded,
} from "@/lib/ai/bulletGenerator";

export const runtime = "nodejs";

export type AiProvider = "auto" | "gemini" | "openai" | "groq" | "ollama";

interface BulletOptimizationItem {
  expId: string;
  bulletIndex: number;
  original: string;
  optimized: string;
  reason: string;
}

interface LlmOptimizePayload {
  optimizedSummary: string;
  bulletOptimizations: Array<{
    expId: string;
    bulletIndex: number;
    optimized: string;
    reason: string;
  }>;
}

function buildPrompt(resume: ResumeContent, missingKeywords: string[]): string {
  return `You are an expert ATS Resume Optimizer.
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
}

async function callGemini(apiKey: string, prompt: string): Promise<LlmOptimizePayload> {
  const endpoint = apiKey.startsWith("AQ.")
    ? `https://aiplatform.googleapis.com/v1/publishers/google/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`
    : `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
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
    throw new Error(`Gemini HTTP ${response.status}`);
  }

  const data = await response.json();
  const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
  if (!rawText) throw new Error("Empty Gemini response");
  return JSON.parse(rawText) as LlmOptimizePayload;
}

async function callOpenAiCompatible(
  url: string,
  apiKey: string | undefined,
  model: string,
  prompt: string
): Promise<LlmOptimizePayload> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const response = await fetch(url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: "You return strict JSON only." },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!response.ok) {
    throw new Error(`Provider HTTP ${response.status}`);
  }

  const data = await response.json();
  const rawText: string = data?.choices?.[0]?.message?.content ?? "";
  if (!rawText) throw new Error("Empty provider response");
  return JSON.parse(rawText) as LlmOptimizePayload;
}

function mapLlmResult(resume: ResumeContent, result: LlmOptimizePayload): BulletOptimizationItem[] {
  const mapped: BulletOptimizationItem[] = [];
  for (const exp of resume.experience) {
    exp.bullets.forEach((orig, idx) => {
      const match = result.bulletOptimizations?.find(
        (b) => b.expId === exp.id && b.bulletIndex === idx
      );
      mapped.push({
        expId: exp.id,
        bulletIndex: idx,
        original: orig,
        optimized: match?.optimized || orig,
        reason: match?.reason || "ATS & impact polish",
      });
    });
  }
  return mapped;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      resume?: ResumeContent;
      missingKeywords?: string[];
      provider?: AiProvider;
      apiKey?: string;
      ollamaModel?: string;
    };

    if (!body?.resume) {
      return NextResponse.json({ error: "Missing resume payload." }, { status: 400 });
    }

    const { resume, missingKeywords = [], provider = "auto", apiKey, ollamaModel } = body;
    const prompt = buildPrompt(resume, missingKeywords);
    const trimmedKey = apiKey?.trim();

    // 1. Explicit OpenAI
    if (provider === "openai" || (provider === "auto" && trimmedKey?.startsWith("sk-"))) {
      const key = trimmedKey || process.env.OPENAI_API_KEY;
      if (key) {
        try {
          const res = await callOpenAiCompatible(
            "https://api.openai.com/v1/chat/completions",
            key,
            "gpt-4o-mini",
            prompt
          );
          return NextResponse.json({
            source: "openai",
            optimizedSummary: res.optimizedSummary,
            bulletOptimizations: mapLlmResult(resume, res),
          });
        } catch (err) {
          return NextResponse.json(
            { error: err instanceof Error ? err.message : "OpenAI call failed." },
            { status: 502 }
          );
        }
      }
    }

    // 2. Explicit Groq (Free tier available with gsk_ keys)
    if (provider === "groq" || (provider === "auto" && trimmedKey?.startsWith("gsk_"))) {
      const key = trimmedKey || process.env.GROQ_API_KEY;
      if (key) {
        try {
          const res = await callOpenAiCompatible(
            "https://api.groq.com/openai/v1/chat/completions",
            key,
            "llama-3.3-70b-versatile",
            prompt
          );
          return NextResponse.json({
            source: "groq",
            optimizedSummary: res.optimizedSummary,
            bulletOptimizations: mapLlmResult(resume, res),
          });
        } catch (err) {
          return NextResponse.json(
            { error: err instanceof Error ? err.message : "Groq call failed." },
            { status: 502 }
          );
        }
      }
    }

    // 3. Local Ollama (Zero API key required)
    if (provider === "ollama") {
      try {
        const res = await callOpenAiCompatible(
          "http://localhost:11434/v1/chat/completions",
          undefined,
          ollamaModel || "llama3.2",
          prompt
        );
        return NextResponse.json({
          source: "ollama",
          optimizedSummary: res.optimizedSummary,
          bulletOptimizations: mapLlmResult(resume, res),
        });
      } catch (err) {
        return NextResponse.json(
          {
            error:
              err instanceof Error
                ? `Ollama unreachable (${err.message}). Make sure Ollama is running on localhost:11434.`
                : "Ollama unreachable.",
          },
          { status: 502 }
        );
      }
    }

    // 4. Gemini (UI-provided key first, then .env.local keys)
    const geminiKeys = [
      trimmedKey,
      process.env.GEMINI_API_KEY,
      process.env.GEMINI_API_KEY_BACKUP,
    ].filter((k): k is string => Boolean(k && k.trim()));

    let lastError = "";
    for (const key of geminiKeys) {
      try {
        const res = await callGemini(key.trim(), prompt);
        if (res.optimizedSummary) {
          return NextResponse.json({
            source: "gemini",
            optimizedSummary: res.optimizedSummary,
            bulletOptimizations: mapLlmResult(resume, res),
          });
        }
      } catch (err) {
        lastError = err instanceof Error ? err.message : "Gemini request failed";
      }
    }

    // 5. Built-in Grounded ATS Engine (Always succeeds, zero external dependency)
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
      source: "builtin",
      note: lastError
        ? `External AI key rejected (${lastError}); used Built-in ATS Engine.`
        : "Used Built-in ATS Engine.",
      optimizedSummary: fallbackSummary,
      bulletOptimizations: fallbackBullets,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Optimization failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
