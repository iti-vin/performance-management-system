import type { Metadata } from "next";
import { Suspense } from "react";

import { PageHeader } from "@/components/molecules/page-header";
import { EMPLOYEE_FILE_TITLE } from "@/features/employee-files/services/employee-names";

import { EmployeeFileContent, type EmployeeFileContentProps } from "./employee-file-content";

export const metadata: Metadata = { title: "202 Files" };

export default function EmployeeFilePage({ params, searchParams }: EmployeeFileContentProps) {
  return (
    <div className="grid w-full min-w-0 gap-4 px-pms-gutter py-6">
      <Suspense
        fallback={
          <>
            <PageHeader title={EMPLOYEE_FILE_TITLE} />
            <p role="status" className="text-pms-body text-muted-foreground">
              Loading the employee file.
            </p>
          </>
        }
      >
        <EmployeeFileContent params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
