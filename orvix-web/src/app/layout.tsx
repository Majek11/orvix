import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { OrganizationJsonLd, SITE_URL } from "@/components/seo/StructuredData";

// Previously these were stub objects, so the fonts referenced by the CSS variables were never
// actually loaded. Load them properly via next/font.
const geistSans = Geist({ subsets: ["latin"], variable: "--font-geist-sans" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

const SITE_DESCRIPTION =
  "Orvix helps backend engineers build the practical skills tutorials can't teach: realistic engineering challenges, architecture decisions, code reviews and mentorship. Free during early access.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  applicationName: "Orvix",
  title: {
    default: "Orvix — Engineering is more than writing code",
    template: "%s | Orvix",
  },
  description: SITE_DESCRIPTION,
  authors: [{ name: "Orvix" }],
  creator: "Orvix",
  publisher: "Orvix",
  // No site-wide canonical: each page declares its own. A root canonical would mark every page
  // as a duplicate of the homepage.
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "Orvix",
    title: "Orvix — Engineering is more than writing code",
    description: SITE_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: "Orvix — Engineering is more than writing code",
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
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
        <OrganizationJsonLd />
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
