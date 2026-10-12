import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

// Previously these were stub objects, so the fonts referenced by the CSS variables were never
// actually loaded. Load them properly via next/font.
const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata: Metadata = {
  metadataBase: new URL("https://useorvix.site"),

  title: {
    default: "Orvix — Engineering Simulation Platform",
    template: "%s | Orvix",
  },
  description:
    "Orvix is an engineering simulation platform that teaches you how great engineers think, decide, and work — through realistic production incidents, architecture reviews, and system design challenges.",
  keywords: [
    "engineering simulation",
    "system design practice",
    "backend engineer training",
    "software architecture",
    "production incidents",
    "engineering career",
    "trade-off analysis",
    "staff engineer mindset",
  ],
  authors: [{ name: "Orvix" }],
  creator: "Orvix",
  publisher: "Orvix",

  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
    ],
    shortcut: "/icon.png",
    apple: "/icon.png",
  },

  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://useorvix.site",
    siteName: "Orvix",
    title: "Orvix — Engineering Simulation Platform",
    description:
      "Stop solving coding questions. Start thinking like a senior engineer. Realistic production scenarios, architecture decisions, and team dynamics.",
    images: [
      {
        url: "/icon.png",
        width: 512,
        height: 512,
        alt: "Orvix // logo",
      },
    ],
  },

  twitter: {
    card: "summary",
    title: "Orvix — Engineering Simulation Platform",
    description:
      "Stop solving coding questions. Start thinking like a senior engineer.",
    images: ["/icon.png"],
    creator: "@orvix",
  },

  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },

  alternates: {
    canonical: "https://useorvix.site",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <TooltipProvider delay={200}>
            {/* Lets keyboard users jump past the navigation; visible only when focused. */}
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground focus:shadow-lg"
            >
              Skip to content
            </a>
            {children}
            <Toaster position="bottom-center" richColors closeButton />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
