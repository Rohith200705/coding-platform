"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { progressApi } from "@/lib/api";
import GeneratingLoader from "@/components/ui/GeneratingLoader";

export default function JourneyPage() {
  const router = useRouter();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await progressApi.getEnrolled();
        const enrollments = (res as any).enrollments ?? [];
        if (!cancelled) {
          if (enrollments.length > 0) {
            // Redirect to the most recently active course
            const sorted = [...enrollments].sort(
              (a: any, b: any) => new Date(b.lastActivityAt || 0).getTime() - new Date(a.lastActivityAt || 0).getTime()
            );
            router.replace(`/journey/${sorted[0].course}`);
          } else {
            router.replace("/courses");
          }
        }
      } catch {
        if (!cancelled) router.replace("/courses");
      }
    })();
    return () => { cancelled = true; };
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center">
      <GeneratingLoader text="Loading your journey" />
    </div>
  );
}
