import { ResumeContent } from "@/types/resume";

export const SAMPLE_RESUME: ResumeContent = {
  id: "resume-default-1",
  title: "Senior Frontend Engineer — SaaS Platform",
  experienceLevel: "mid_senior",
  templateId: "modern",
  styleConfig: {
    fontFamily: "Source Sans 3",
    fontSizePt: 10,
    lineHeight: 1.35,
    sectionSpacing: 12,
    pageSize: "letter",
    accentColor: "#0f766e",
    showDividers: true,
  },
  contact: {
    fullName: "Alex Rivera",
    email: "alex.rivera@example.com",
    phone: "(415) 555-0194",
    location: "San Francisco, CA",
    linkedin: "linkedin.com/in/alexrivera",
    website: "github.com/alexrivera",
  },
  summary:
    "Senior Frontend Engineer with 7+ years of experience building high-throughput React, TypeScript, and Next.js web applications. Led UI architecture migrations that cut bundle size by 38% and improved Core Web Vitals across 2M+ monthly active users.",
  experience: [
    {
      id: "exp-1",
      role: "Senior Frontend Engineer",
      company: "PulseMetrics",
      location: "San Francisco, CA",
      startDate: "March 2022",
      endDate: "Present",
      bullets: [
        "Architected a modular Next.js and TypeScript design system adopted by 6 product squads, reducing UI defect rates by 42%.",
        "Optimized real-time analytics dashboards using React virtualization and TanStack Query, cutting p95 interaction latency from 480ms to 110ms.",
        "Mentored 5 mid-level engineers through structured PR reviews, automated Playwright E2E gates, and performance budgets.",
      ],
    },
    {
      id: "exp-2",
      role: "Software Engineer",
      company: "CloudScale Labs",
      location: "Seattle, WA",
      startDate: "June 2019",
      endDate: "February 2022",
      bullets: [
        "Built Node.js and GraphQL BFF endpoints serving 120,000+ daily active users with 99.95% uptime.",
        "Led migration from legacy JavaScript to strict TypeScript, eliminating 30% of runtime type errors in production.",
        "Collaborated with Product and Design to launch self-serve onboarding, lifting trial-to-paid conversion by 18%.",
      ],
    },
  ],
  projects: [
    {
      id: "proj-1",
      name: "OpenParse ATS",
      roleOrStack: "TypeScript, PDF.js, Vitest",
      date: "January 2024",
      bullets: [
        "Created an open-source resume parser X-ray tool that visualizes plain-text extraction order for Greenhouse and Lever ATS pipelines.",
      ],
    },
  ],
  education: [
    {
      id: "edu-1",
      degree: "B.S. in Computer Science",
      institution: "University of Washington",
      location: "Seattle, WA",
      graduationDate: "May 2019",
      details: "Magna Cum Laude, Dean's List",
    },
  ],
  skills: [
    {
      id: "skill-1",
      category: "Languages & Frameworks",
      items: ["TypeScript", "JavaScript", "React", "Next.js", "Node.js", "HTML5", "CSS3"],
    },
    {
      id: "skill-2",
      category: "State, Testing & Tooling",
      items: ["Zustand", "TanStack Query", "Playwright", "Vitest", "Tailwind CSS", "Docker"],
    },
  ],
  targetJobTitle: "Senior Software Engineer, Frontend Platform",
  targetJobDescription: `We are looking for a Senior Software Engineer, Frontend Platform to build developer tooling and high-performance web dashboards.
Requirements:
- 5+ years of production experience with React, TypeScript, and Next.js
- Deep expertise in web performance, Core Web Vitals, and state management
- Experience with Node.js, RESTful APIs, CI/CD, and automated testing (Playwright or Vitest)
- Strong collaboration with product and design teams
Nice to have:
- Design systems, GraphQL, Docker, Kubernetes`,
};
