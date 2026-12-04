import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "ReziFlow — AI Resume Builder & ATS Optimizer",
  description:
    "ATS-safe resume builder with 27-check real-time scoring, hybrid keyword targeting, grounded AI bullet generation, and clean PDF/DOCX export.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
