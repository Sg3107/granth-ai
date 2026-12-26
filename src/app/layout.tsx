import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GranthAI (Smriti) — Interactive 3D Book Reader & AI Recall Studio",
  description:
    "Read full PDFs in an interactive 3D reader, translate across Indian languages, flip genre-smart cards, and test spoken Feynman recall with Sarvam AI.",
};

const THEME_INIT_SCRIPT = `
try {
  var saved = localStorage.getItem('granthai_theme');
  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  if (saved === 'dark' || (!saved && prefersDark)) {
    document.documentElement.classList.add('dark');
  } else {
    document.documentElement.classList.remove('dark');
  }
} catch (e) {}
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500..800;1,9..144,400..600&family=JetBrains+Mono:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="min-h-screen font-sans antialiased transition-colors duration-300 selection:bg-[#ffe0d4] selection:text-[#111226] dark:selection:bg-[#5b4bff]/40 dark:selection:text-white">
        {children}
      </body>
    </html>
  );
}
