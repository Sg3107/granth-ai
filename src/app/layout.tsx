import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GranthAI (Smriti) — Literary Book Sanctuary & Active Recall",
  description:
    "Read full PDFs in a tactile 3D book sanctuary, translate across Indian languages, speak your Feynman recall, and master every page with Sarvam AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased selection:bg-[#fde2d4] selection:text-[#1a1715]">
        {children}
      </body>
    </html>
  );
}
