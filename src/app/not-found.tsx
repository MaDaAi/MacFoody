import Link from "next/link";

import { EmptyState, buttonClass } from "@/components/ui";

export default function NotFound() {
  return (
    <EmptyState title="We couldn't find that" action={<Link href="/" className={buttonClass()}>Back to Explore</Link>}>
      The dish or page may have been removed from the menu, or the link is wrong.
    </EmptyState>
  );
}
