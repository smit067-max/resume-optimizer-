import { NextRequest, NextResponse } from "next/server";
import mammoth from "mammoth";
import { extractText } from "unpdf";
import { parseResumeFromText } from "@/lib/parser/resumeTextParser";

export const runtime = "nodejs";

const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!file || !(file instanceof File)) {
      return NextResponse.json({ error: "No resume file provided." }, { status: 400 });
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "File exceeds 5 MB limit." },
        { status: 400 }
      );
    }

    const name = file.name.toLowerCase();
    const arrayBuffer = await file.arrayBuffer();
    let rawText = "";

    if (name.endsWith(".pdf")) {
      const result = await extractText(new Uint8Array(arrayBuffer), { mergePages: true });
      rawText = Array.isArray(result.text) ? result.text.join("\n") : result.text;
    } else if (name.endsWith(".docx")) {
      const result = await mammoth.extractRawText({ buffer: Buffer.from(arrayBuffer) });
      rawText = result.value;
    } else if (name.endsWith(".txt") || name.endsWith(".md")) {
      rawText = new TextDecoder("utf-8").decode(arrayBuffer);
    } else {
      return NextResponse.json(
        { error: "Unsupported format. Upload a PDF, DOCX, or TXT file." },
        { status: 400 }
      );
    }

    if (!rawText.trim()) {
      return NextResponse.json(
        { error: "Could not extract readable text from this file (image-only PDFs are not ATS-readable)." },
        { status: 422 }
      );
    }

    const parsedResume = parseResumeFromText(rawText, file.name);
    return NextResponse.json({ rawText, parsedResume });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to parse resume.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
