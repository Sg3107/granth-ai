import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GranthAI (Smriti) — Voice & Active Recall Reading Companion",
  description:
    "Read in any Indian language, speak your Feynman summary in Hinglish/Teluglish, and get instant calibrated recall scoring powered by the 5-product Sarvam AI stack.",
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
