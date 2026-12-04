import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun,
} from "docx";
import { ResumeContent } from "@/types/resume";

/**
 * Generates an ATS-clean, single-column DOCX file with zero tables, zero text boxes,
 * and contact details placed directly in the document body (no header/footer).
 */
export async function exportResumeToDocx(resume: ResumeContent): Promise<Blob> {
  const font = resume.styleConfig.fontFamily;
  const bodySizeHalfPt = Math.round(resume.styleConfig.fontSizePt * 2);
  const children: Paragraph[] = [];

  // Name
  children.push(
    new Paragraph({
      alignment:
        resume.templateId === "harvard" || resume.templateId === "standard"
          ? AlignmentType.CENTER
          : AlignmentType.LEFT,
      spacing: { after: 60 },
      children: [
        new TextRun({
          text: resume.contact.fullName || "Your Name",
          bold: true,
          size: bodySizeHalfPt + 12,
          font,
          color: resume.templateId === "modern" ? "0F766E" : "111827",
        }),
      ],
    })
  );

  // Contact line in document body (ATS-safe)
  const contactParts = [
    resume.contact.location,
    resume.contact.email,
    resume.contact.phone,
    resume.contact.linkedin,
    resume.contact.website,
  ].filter(Boolean);

  children.push(
    new Paragraph({
      alignment:
        resume.templateId === "harvard" || resume.templateId === "standard"
          ? AlignmentType.CENTER
          : AlignmentType.LEFT,
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: contactParts.join("  •  "),
          size: bodySizeHalfPt - 2,
          font,
          color: "4B5563",
        }),
      ],
    })
  );

  const addSectionHeading = (title: string) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 160, after: 80 },
        border: resume.styleConfig.showDividers
          ? {
              bottom: {
                color: "D1D5DB",
                space: 2,
                style: BorderStyle.SINGLE,
                size: 6,
              },
            }
          : undefined,
        children: [
          new TextRun({
            text: title.toUpperCase(),
            bold: true,
            size: bodySizeHalfPt + 2,
            font,
            color: resume.templateId === "modern" ? "0F766E" : "111827",
          }),
        ],
      })
    );
  };

  if (resume.summary.trim()) {
    addSectionHeading("Summary");
    children.push(
      new Paragraph({
        spacing: { after: 100 },
        children: [new TextRun({ text: resume.summary, size: bodySizeHalfPt, font })],
      })
    );
  }

  if (resume.experience.length > 0) {
    addSectionHeading("Experience");
    for (const exp of resume.experience) {
      children.push(
        new Paragraph({
          spacing: { before: 80, after: 20 },
          children: [
            new TextRun({ text: exp.role || "Role", bold: true, size: bodySizeHalfPt, font }),
            new TextRun({
              text: exp.company ? `  |  ${exp.company}` : "",
              size: bodySizeHalfPt,
              font,
            }),
          ],
        })
      );
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({
              text: `${exp.startDate} – ${exp.endDate}${exp.location ? `  •  ${exp.location}` : ""}`,
              italics: true,
              size: bodySizeHalfPt - 2,
              font,
              color: "6B7280",
            }),
          ],
        })
      );
      for (const b of exp.bullets.filter((x) => x.trim())) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40 },
            children: [new TextRun({ text: b, size: bodySizeHalfPt, font })],
          })
        );
      }
    }
  }

  if (resume.projects.length > 0) {
    addSectionHeading("Projects");
    for (const proj of resume.projects) {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 20 },
          children: [
            new TextRun({ text: proj.name, bold: true, size: bodySizeHalfPt, font }),
            new TextRun({
              text: proj.roleOrStack ? `  (${proj.roleOrStack})` : "",
              size: bodySizeHalfPt - 1,
              font,
              color: "4B5563",
            }),
            new TextRun({
              text: proj.date ? `  •  ${proj.date}` : "",
              size: bodySizeHalfPt - 2,
              font,
              color: "6B7280",
            }),
          ],
        })
      );
      for (const b of proj.bullets.filter((x) => x.trim())) {
        children.push(
          new Paragraph({
            bullet: { level: 0 },
            spacing: { after: 40 },
            children: [new TextRun({ text: b, size: bodySizeHalfPt, font })],
          })
        );
      }
    }
  }

  if (resume.education.length > 0) {
    addSectionHeading("Education");
    for (const ed of resume.education) {
      children.push(
        new Paragraph({
          spacing: { before: 60, after: 40 },
          children: [
            new TextRun({ text: ed.degree, bold: true, size: bodySizeHalfPt, font }),
            new TextRun({ text: `  |  ${ed.institution}`, size: bodySizeHalfPt, font }),
            new TextRun({
              text: ed.graduationDate ? `  (${ed.graduationDate})` : "",
              size: bodySizeHalfPt - 2,
              font,
              color: "6B7280",
            }),
          ],
        })
      );
      if (ed.details.trim()) {
        children.push(
          new Paragraph({
            spacing: { after: 40 },
            children: [
              new TextRun({ text: ed.details, size: bodySizeHalfPt - 1, font, color: "4B5563" }),
            ],
          })
        );
      }
    }
  }

  if (resume.skills.length > 0) {
    addSectionHeading("Skills");
    for (const group of resume.skills) {
      children.push(
        new Paragraph({
          spacing: { after: 40 },
          children: [
            new TextRun({ text: `${group.category}: `, bold: true, size: bodySizeHalfPt, font }),
            new TextRun({ text: group.items.join(", "), size: bodySizeHalfPt, font }),
          ],
        })
      );
    }
  }

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            margin: { top: 720, right: 720, bottom: 720, left: 720 },
          },
        },
        children,
      },
    ],
  });

  return Packer.toBlob(doc);
}
