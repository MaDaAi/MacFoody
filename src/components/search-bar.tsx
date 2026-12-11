"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

const EXAMPLES = [
  "halal meals under $12",
  "what can I eat at Centro today",
  "at least 30 g protein",
  "vegan dinner",
  "highest rated today",
  "dairy-free breakfast",
];

function SearchBarInner() {
  const pathname = usePathname();
  const params = useSearchParams();
  const current = pathname === "/search" ? (params.get("q") ?? "") : "";
  return <SearchForm key={current} initial={current} />;
}

function SearchForm({ initial }: { initial: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial);
  const [hint, setHint] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setHint((h) => (h + 1) % EXAMPLES.length), 3500);
    return () => clearInterval(t);
  }, []);

  return (
    <form
      role="search"
      className="relative flex-1"
      onSubmit={(e) => {
        e.preventDefault();
        const q = value.trim();
        router.push(q ? `/search?q=${encodeURIComponent(q)}` : "/search");
      }}
    >
      <label htmlFor="global-search" className="sr-only">
        Search campus food
      </label>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
      <input
        id="global-search"
        type="search"
        value={value}
        maxLength={200}
        onChange={(e) => setValue(e.target.value)}
        placeholder={`Try "${EXAMPLES[hint]}"`}
        className="h-11 w-full rounded-full border border-border bg-surface pl-10 pr-4 text-sm placeholder:text-muted focus:border-primary focus:outline-none"
        autoComplete="off"
        enterKeyHint="search"
      />
    </form>
  );
}

export function SearchBar() {
  return (
    <Suspense fallback={<div className="h-11 flex-1 rounded-full border border-border bg-surface" />}>
      <SearchBarInner />
    </Suspense>
  );
}
