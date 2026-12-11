import Image from "next/image";
import type { ReactNode } from "react";

import { AuthShowcase } from "@/features/auth/components/auth-showcase";
import fullLogo from "../../public/assets/hrdotnet-logo-full.png";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-svh bg-card lg:grid-cols-[11fr_13fr]">
      <div className="grid min-w-0 content-start justify-items-center px-pms-gutter py-6 lg:pt-[clamp(1.5rem,11svh,7.5rem)]">
        <div className="grid w-full min-w-0 max-w-lg content-start gap-[clamp(1.5rem,8svh,5.5rem)]">
          {/* The file has an empty margin: the negative one puts the mark in line with the form. */}
          <Image
            src={fullLogo}
            alt="HRDotNet Performance"
            loading="eager"
            fetchPriority="high"
            sizes="20rem"
            className="-ml-3 h-auto w-64 lg:-ml-4 lg:w-80"
          />
          <div className="grid gap-8">{children}</div>
        </div>
      </div>
      <AuthShowcase />
    </main>
  );
}
