import type { Metadata } from "next";
import {
  Abhaya_Libre,
  Italiana,
  Jacques_Francois,
  Italianno,
} from "next/font/google"; // Import specific fonts
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";
import { DesignProvider } from "@/lib/design-context";
import { SiteContentProvider } from "@/lib/site-content-context";
import { MotionSettings } from "@/components/MotionSettings";
import { AuthProvider } from "@/lib/auth-context";
import { cn } from "@/components/ui/utils";

const abhayaLibre = Abhaya_Libre({
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  variable: "--font-abhaya-libre",
});

const italiana = Italiana({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-italiana",
});

const jacquesFrancois = Jacques_Francois({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-jacques-francois",
});

const italianno = Italianno({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-italianno",
});

const NAME = "Prism";
const TITLE = "Prism — See your home before it exists";
const DESCRIPTION = "Draw your home, furnish it with thousands of 3D pieces, and walk through it by day and by night.";
// Vercel fills this in with the site's own address
const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

/** The share picture is opengraph-image.jpg in this folder. */
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: { default: TITLE, template: `%s — ${NAME}` },
  description: DESCRIPTION,
  keywords: ["home planner", "interior design", "3D room design", "furniture", "floor plan"],
  openGraph: { siteName: NAME, type: "website" },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // Font variables sit on <html> because the theme in globals.css reads them from :root
    <html lang="en" className={cn(abhayaLibre.variable, italiana.variable, jacquesFrancois.variable, italianno.variable)}>
      <body
        suppressHydrationWarning
        className={cn(
          "antialiased min-h-screen bg-[#233529] text-white selection:bg-[#f3b5a1] selection:text-[#233529]",
          "font-sans",
        )}
      >
        {/* Global Grid Pattern Background */}
        <div
          className="fixed inset-0 pointer-events-none opacity-20 z-[-1]"
          style={{
            backgroundImage: `
              linear-gradient(to right, rgba(255, 255, 255, 0.1) 1px, transparent 1px),
              linear-gradient(to bottom, rgba(255, 255, 255, 0.1) 1px, transparent 1px)
            `,
            backgroundSize: '4rem 100%',
          }}
        />
        <AuthProvider>
          <SiteContentProvider>
            <DesignProvider>
              <MotionSettings>{children}</MotionSettings>
              <Toaster />
            </DesignProvider>
          </SiteContentProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
