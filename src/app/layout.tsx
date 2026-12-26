import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GranthAI (Smriti) — Interactive 3D Book Reader & AI Recall Studio",
  description:
    "Read full PDFs in an interactive 3D reader, translate across Indian languages, flip genre-smart cards, and test spoken Feynman recall with Sarvam AI.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500..800;1,9..144,400..600&family=JetBrains+Mono:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen font-sans antialiased selection:bg-[#ffe0d4] selection:text-[#111226]">
        {children}
      </body>
    </html>
  );
}
