"use client";

import { EmptyState, Button } from "@/components/ui";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <EmptyState title="Something went wrong" action={<Button onClick={reset}>Try again</Button>}>
      This page hit an error. If you&apos;re offline, recently viewed menus may still be available.
    </EmptyState>
  );
}
