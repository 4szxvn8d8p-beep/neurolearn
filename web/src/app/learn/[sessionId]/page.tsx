import { Suspense } from "react";
import { LearnView } from "@/components/learning/learn-view";
import { PageSkeleton } from "@/components/ui/page-skeleton";

/** Static export: one shell page; the service worker serves it for every real id. */
export function generateStaticParams() {
  return [{ sessionId: "_" }];
}

export default function LearnPage({ params }: PageProps<"/learn/[sessionId]">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <LearnView params={params} />
    </Suspense>
  );
}
