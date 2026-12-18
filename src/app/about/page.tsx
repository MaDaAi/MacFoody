import type { Metadata } from "next";
import Link from "next/link";

import { Prose } from "@/components/prose";
import { PageHeader } from "@/components/ui";
import { getMenuDay } from "@/lib/data";
import { formatCampusDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "About & data sources" };
export const revalidate = 600;

const TEAM = [
  {
    name: "Mansoor Alakoozai",
    initials: "MA",
    role: "Creator, design and development",
    links: [
      { label: "Instagram", handle: "@malakoozai", href: "https://www.instagram.com/malakoozai/" },
      { label: "GitHub", handle: "@MaDaAi", href: "https://github.com/MaDaAi" },
      { label: "LinkedIn", handle: "Mansoor Alakoozai", href: "https://www.linkedin.com/in/mansoor-alakoozai-b98659326/" },
    ],
  },
];

export default async function AboutPage() {
  const day = await getMenuDay();
  return (
    <Prose>
      <PageHeader title="About MacFoody" subtitle="Eat smarter at Mac." />
      <p>
        MacFoody helps McMaster students answer: what can I eat today, where, how much does it cost, does it fit my diet, is it worth it, and can I afford it? It&apos;s free, built by a student, and <strong>not affiliated with McMaster University</strong>.
      </p>
      <h2>The team</h2>
      <p>MacFoody is made by a McMaster student who wanted an easier way to figure out what to eat on campus.</p>
      <ul className="grid gap-3 sm:grid-cols-2">
        {TEAM.map((member) => (
          <li key={member.name} className="ml-0! flex list-none! items-start gap-3 rounded-[var(--radius-card)] border border-border bg-surface p-4 shadow-card">
            <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-primary font-display text-lg font-bold text-white">
              {member.initials}
            </span>
            <div className="min-w-0">
              <p className="font-display font-bold text-text!">{member.name}</p>
              <p className="text-sm text-muted!">{member.role}</p>
              <div className="mt-2 flex flex-wrap gap-2 text-sm">
                {member.links.map((link) => (
                  <a
                    key={link.href}
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-6 items-center rounded-full bg-primary-soft px-2.5 py-0.5 no-underline!"
                  >
                    {link.label} · {link.handle}
                  </a>
                ))}
              </div>
            </div>
          </li>
        ))}
      </ul>
      <h2>Where the data comes from</h2>
      <ul>
        <li>
          <strong>Menus, prices, nutrition, ingredients, allergens and dietary tags:</strong> McMaster&apos;s public{" "}
          <a href="https://macnutrition.mcmaster.ca/Nutrition/ServiceMenuReport/Today" target="_blank" rel="noopener noreferrer">
            MacNutrition menu report
          </a>
          , synced automatically{day.fetchedAt ? ` (last retrieved ${formatCampusDateTime(day.fetchedAt)})` : ""}. See the{" "}
          <Link href="/data">proof and sync history</Link>.
        </li>
        <li>
          <strong>Hours:</strong> the{" "}
          <a href="https://hospitality.mcmaster.ca/maceats/open-now/" target="_blank" rel="noopener noreferrer">
            Hospitality Services &quot;Open Now&quot;
          </a>{" "}
          page.
        </li>
        <li>
          <strong>Meal-plan rules:</strong>{" "}
          <a href="https://hospitality.mcmaster.ca/meal-plans-and-cards/meal-plans/" target="_blank" rel="noopener noreferrer">
            Residence Meal Plans 2026–2027
          </a>
          .
        </li>
        <li>
          <strong>Ratings, reviews and photos:</strong> MacFoody users only. We never generate or import fake community content.
        </li>
      </ul>
      <h2>What we don&apos;t do</h2>
      <ul>
        <li>We never guess a dish is halal, vegan or allergen-free from its name. Only official classifications count.</li>
        <li>Missing prices or nutrition values are shown as missing, never filled in.</li>
        <li>A dish on the menu isn&apos;t guaranteed to be in stock.</li>
        <li>The official site currently shows the same station menus for every date, so MacFoody shows today&apos;s menu only rather than presenting copies as future menus.</li>
        <li>We never connect to your MacCard or MacID account.</li>
      </ul>
      <h2>Allergy notice</h2>
      <p>The official source says to speak to a Hospitality Manager for the most up-to-date allergen information. Kitchens are shared and recipes change, so please confirm before ordering if you have a serious allergy.</p>
      <h2>Open source</h2>
      <p>
        MacFoody is open source on{" "}
        <a href="https://github.com/MaDaAi/MacFoody" target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
        {" "}under the MIT licence. Issues and contributions are welcome. It&apos;s built on open-source software and fonts whose
        licences and copyright notices are listed in the{" "}
        <a href="/third-party-notices.txt" target="_blank" rel="noopener noreferrer">
          third-party notices
        </a>
        . Menu data comes from McMaster Hospitality Services and remains McMaster&apos;s; MacFoody republishes it unchanged for
        non-commercial student use, with links back to the official source.
      </p>
    </Prose>
  );
}
