import { ChevronLeftIcon } from "lucide-react";

import { GuardedLink } from "@/components/molecules/guarded-link";

/** "Back to 202 Files", over the header. Inside a form with unsaved work it asks first. */
export function BackLink({ href }: { href: string }) {
  return (
    <GuardedLink href={href} className="inline-flex min-h-pms-touch w-fit items-center gap-1 rounded-pms-control text-pms-label text-primary">
      <ChevronLeftIcon aria-hidden="true" className="size-4" />
      Back to 202 Files
    </GuardedLink>
  );
}
