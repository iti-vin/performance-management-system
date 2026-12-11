import type { Metadata } from "next";
import { JetBrains_Mono, Poppins } from "next/font/google";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryProvider } from "@/context/query-provider";
import { ThemeProvider } from "@/context/theme-provider";
import { SignInSplash } from "@/features/auth/components/sign-in-splash";
import "./globals.css";

// Poppins is not a variable font: every weight the screens use is listed.
const poppins = Poppins({
  variable: "--font-poppins",
  weight: ["400", "500", "600", "700"],
  subsets: ["latin"],
  display: "swap",
});

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "HRDotNet Performance",
  description:
    "Manage employee KPI reporting and verification, configure review cycles, conduct staged evaluations, and release performance results.",
  manifest: "/logo/site.webmanifest",
  icons: {
    apple: "/logo/apple-touch-icon.png",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${poppins.variable} ${jetBrainsMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col" suppressHydrationWarning>
        <ThemeProvider>
          <QueryProvider>
            <Toaster>
              <TooltipProvider>{children}</TooltipProvider>
              <SignInSplash />
            </Toaster>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
