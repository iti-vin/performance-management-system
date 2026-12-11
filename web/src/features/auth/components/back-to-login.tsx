import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { AUTH_LINK_CLASS } from "@/constants/auth-visual";

export function BackToLogin() {
  return (
    <Link href="/login" className={`${AUTH_LINK_CLASS} flex min-h-pms-touch items-center gap-2 justify-self-center`}>
      <ArrowLeft aria-hidden="true" className="size-4" />
      Back to Login
    </Link>
  );
}
