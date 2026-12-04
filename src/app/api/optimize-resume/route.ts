import { NextRequest, NextResponse } from "next/server";
import { ResumeContent } from "@/types/resume";
import {
  optimizeSummaryForJd,
  rewriteBulletGrounded,
} from "@/lib/ai/bulletGenerator";
import { rankBulletsByJd } from "@/lib/generator/hybridResumeEngine";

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
    bulletIndex: number | string;
    optimized: string;
    reason: string;
  }>;
}

function safeParseJsonPayload(rawText: string): LlmOptimizePayload {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  const slice = start !== -1 && end !== -1 ? cleaned.slice(start, end + 1) : cleaned;
  return JSON.parse(slice) as LlmOptimizePayload;
}

function buildPrompt(resume: ResumeContent, missingKeywords: string[]): string {
  return `You are an expert ATS Resume Optimizer and Career Coach.
Rewrite and tailor the candidate's professional summary and EVERY experience bullet point for the target role and job description below.

RULES:
1. NEVER invent or fabricate numbers, percentages, team sizes, or user counts. If a bullet lacks a metric, use a bracketed placeholder like [X%] or [N] so the user can fill in their real figure. If the original bullet already has real numbers, KEEP them exact.
2. Lead every bullet with a strong action verb. Remove personal pronouns (I, me, my, we, our).
3. Naturally weave in relevant missing keywords where truthful to the experience: ${missingKeywords.join(", ") || "None"}.
4. Improve clarity, impact, and ATS readability of every bullet.
5. Return ONLY valid JSON matching this exact schema:
{
  "optimizedSummary": "string (2-3 sentences, 40-75 words, tailored to target role)",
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
  const models = ["gemini-2.5-flash", "gemini-2.0-flash"];
  let lastStatus = 0;
  let lastMsg = "";

  for (const model of models) {
    const endpoint = apiKey.startsWith("AQ.")
      ? `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(
          apiKey
        )}`
      : `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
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

    if (response.ok) {
      const data = await response.json();
      const rawText: string = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      if (!rawText) throw new Error("Empty Gemini response");
      return safeParseJsonPayload(rawText);
    }

    lastStatus = response.status;
    try {
      const errJson = await response.json();
      lastMsg = errJson?.error?.message || `HTTP ${response.status}`;
    } catch {
      lastMsg = `HTTP ${response.status}`;
    }

    // Only retry next model on 404 (model not found)
    if (response.status !== 404) {
      throw new Error(`Gemini HTTP ${lastStatus}: ${lastMsg}`);
    }
  }

  throw new Error(`Gemini HTTP ${lastStatus}: ${lastMsg}`);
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
    let detail = `HTTP ${response.status}`;
    try {
      const errJson = await response.json();
      detail = errJson?.error?.message || detail;
    } catch {
      // ignore
    }
    throw new Error(`Provider error (${detail})`);
  }

  const data = await response.json();
  const rawText: string = data?.choices?.[0]?.message?.content ?? "";
  if (!rawText) throw new Error("Empty provider response");
  return safeParseJsonPayload(rawText);
}

function mapLlmResult(resume: ResumeContent, result: LlmOptimizePayload): BulletOptimizationItem[] {
  const mapped: BulletOptimizationItem[] = [];
  for (const exp of resume.experience) {
    exp.bullets.forEach((orig, idx) => {
      const match = result.bulletOptimizations?.find(
        (b) => b.expId === exp.id && Number(b.bulletIndex) === idx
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
      testOnly?: boolean;
    };

    const {
      resume,
      missingKeywords = [],
      provider = "auto",
      apiKey,
      ollamaModel,
      testOnly = false,
    } = body ?? {};

    const trimmedKey = apiKey?.trim();

    if (testOnly) {
      const testPrompt =
        'Return ONLY valid JSON: {"optimizedSummary":"OK","bulletOptimizations":[]}';
      try {
        if (provider === "openai" || (provider === "auto" && trimmedKey?.startsWith("sk-"))) {
          if (!trimmedKey) return NextResponse.json({ ok: false, error: "Enter an OpenAI sk-... key." }, { status: 400 });
          await callOpenAiCompatible("https://api.openai.com/v1/chat/completions", trimmedKey, "gpt-4o-mini", testPrompt);
          return NextResponse.json({ ok: true, provider: "openai", message: "OpenAI key is valid and working!" });
        }
        if (provider === "groq" || (provider === "auto" && trimmedKey?.startsWith("gsk_"))) {
          if (!trimmedKey) return NextResponse.json({ ok: false, error: "Enter a Groq gsk_... key." }, { status: 400 });
          await callOpenAiCompatible("https://api.groq.com/openai/v1/chat/completions", trimmedKey, "llama-3.3-70b-versatile", testPrompt);
          return NextResponse.json({ ok: true, provider: "groq", message: "Groq key is valid and working!" });
        }
        if (provider === "ollama") {
          await callOpenAiCompatible("http://localhost:11434/v1/chat/completions", undefined, ollamaModel || "llama3.2", testPrompt);
          return NextResponse.json({ ok: true, provider: "ollama", message: "Local Ollama is running and connected!" });
        }
        const keyToTest = trimmedKey || process.env.GEMINI_API_KEY;
        if (!keyToTest) return NextResponse.json({ ok: false, error: "No Gemini API key provided." }, { status: 400 });
        await callGemini(keyToTest, testPrompt);
        return NextResponse.json({ ok: true, provider: "gemini", message: "Gemini API key is valid and working!" });
      } catch (err) {
        return NextResponse.json(
          { ok: false, error: err instanceof Error ? err.message : "Key test failed." },
          { status: 400 }
        );
      }
    }

    if (!resume) {
      return NextResponse.json({ error: "Missing resume payload." }, { status: 400 });
    }

    const prompt = buildPrompt(resume, missingKeywords);

    // 1. OpenAI
    if (provider === "openai" || (provider === "auto" && trimmedKey?.startsWith("sk-"))) {
      const key = trimmedKey || process.env.OPENAI_API_KEY;
      if (!key) {
        return NextResponse.json({ error: "OpenAI API key is missing." }, { status: 400 });
      }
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
    }

    // 2. Groq
    if (provider === "groq" || (provider === "auto" && trimmedKey?.startsWith("gsk_"))) {
      const key = trimmedKey || process.env.GROQ_API_KEY;
      if (!key) {
        return NextResponse.json({ error: "Groq API key is missing." }, { status: 400 });
      }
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
    }

    // 3. Local Ollama
    if (provider === "ollama") {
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
    }

    // 4. Gemini (explicit key -> return error if it fails; auto -> try .env.local then built-in)
    if (provider === "gemini" && trimmedKey) {
      const res = await callGemini(trimmedKey, prompt);
      return NextResponse.json({
        source: "gemini",
        optimizedSummary: res.optimizedSummary,
        bulletOptimizations: mapLlmResult(resume, res),
      });
    }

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

    // 5. Hybrid Deterministic + Ranked Corpus Engine fallback in Auto mode
    const fallbackSummary = optimizeSummaryForJd(resume, missingKeywords);
    const rankedCorpus = rankBulletsByJd({
      role: resume.targetJobTitle || resume.experience[0]?.role || "Specialist",
      jobDescription: resume.targetJobDescription || "",
      skills: resume.skills.flatMap((s) => s.items),
      experienceLevel: resume.experienceLevel,
      limit: 6,
    });

    let kwIdx = 0;
    const fallbackBullets: BulletOptimizationItem[] = resume.experience.flatMap((exp) =>
      exp.bullets.map((orig, idx) => {
        const kw = missingKeywords[kwIdx];
        if (kw) kwIdx += 1;
        const rewritten = rewriteBulletGrounded({ original: orig, targetKeyword: kw });
        const optimized =
          orig.trim().length < 20 && rankedCorpus[idx] ? rankedCorpus[idx] : rewritten;
        return {
          expId: exp.id,
          bulletIndex: idx,
          original: orig,
          optimized,
          reason: kw ? `Hybrid: weave "${kw}" & sharpen` : "Hybrid: action verb & metric check",
        };
      })
    );

    return NextResponse.json({
      source: "builtin",
      note: lastError
        ? `External key rejected (${lastError}); used Hybrid Deterministic Engine.`
        : "Used Hybrid Deterministic Engine.",
      optimizedSummary: fallbackSummary,
      bulletOptimizations: fallbackBullets,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Optimization failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
