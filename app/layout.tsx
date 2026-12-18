import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Flagship Sales Dashboard",
  description: "Sales pacing, pipeline and next steps",
};

// Before anyone has picked day or night, follow the computer's setting. Runs
// before the page is drawn, so it never flashes the wrong colours.
const FOLLOW_COMPUTER = `if(window.matchMedia("(prefers-color-scheme: dark)").matches)document.documentElement.classList.add("dark")`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Each person's choice is kept in a cookie: "light" or "dark".
  const theme = (await cookies()).get("theme")?.value;
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased ${theme === "dark" ? "dark" : ""}`}
    >
      <head>{!theme && <script dangerouslySetInnerHTML={{ __html: FOLLOW_COMPUTER }} />}</head>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
