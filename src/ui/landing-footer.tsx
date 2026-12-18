import Link from "next/link";
import { ArrowUpIcon } from "@phosphor-icons/react/dist/ssr/ArrowUp";
import { GitHubLink } from "./github-link";
import { VisitLogo, VisitMark } from "./visit-logo";

const groups = [
  { title: "Explore", links: [
    { href: "#how-it-works", label: "How it works" },
    { href: "#coverage", label: "Shift coverage" },
    { href: "#briefing", label: "Caregiver briefing" },
  ] },
  { title: "Review the handoff", links: [
    { href: "#readiness", label: "Visit readiness" },
    { href: "#activity-history", label: "Activity timeline" },
  ] },
  { title: "Get started", links: [
    { href: "/demo", label: "Open the demo" },
    { href: "/office/visits", label: "Sign in" },
    { href: "#top", label: "Back to top", top: true },
  ] },
];

export function LandingFooter() {
  return <footer className="border-t border-[#e9dbd0] bg-[#f3eee8]">
    <div className="mx-auto max-w-[1200px] px-5 pb-7 pt-9 sm:px-8 sm:pt-12 lg:px-12">
      <div className="grid grid-cols-2 gap-x-6 gap-y-7 md:grid-cols-[1.35fr_1fr_1fr_1fr]">
        <div className="col-span-2 md:col-span-1">
          <Link href="#top" className="inline-flex items-center gap-2 text-[15px]"><VisitLogo /></Link>
          <p className="mt-3 text-sm text-muted">First-visit handoffs for home care.</p>
          <div className="mt-1.5"><GitHubLink showLabel /></div>
        </div>
        {groups.map(({ title, links }) => <nav key={title} aria-label={title}>
          <h2 className="text-sm font-semibold">{title}</h2>
          <span aria-hidden className="mb-3 mt-2 block h-px w-10 bg-linear-to-r from-[#a84410] to-[#e4ac7c]" />
          <ul className="space-y-2 text-sm text-muted">
            {links.map((link) => <li key={link.href}>
              <Link href={link.href} className="inline-flex items-center gap-1.5 underline-offset-4 hover:text-primary hover:underline">
                {link.label}{"top" in link && <ArrowUpIcon size={13} aria-hidden />}
              </Link>
            </li>)}
          </ul>
        </nav>)}
      </div>
      <div aria-hidden className="mt-9 flex items-center justify-center gap-[2vw] whitespace-nowrap font-display text-[clamp(1.65rem,7.9vw,7.1rem)] font-semibold leading-none tracking-[-0.075em] text-[#dcd1c6] [text-shadow:0_1px_0_#fff9f3,0_-1px_1px_#79645335] sm:mt-14">
        <VisitMark className="size-[0.78em] text-[#cfbdad]" /> <span>First Visit Readiness</span>
      </div>
      <p className="mt-4 text-center text-xs text-muted sm:mt-7">Portfolio project</p>
    </div>
    <div aria-hidden className="h-8 bg-[repeating-linear-gradient(108deg,transparent_0px,transparent_49px,#ffffff9c_50px,transparent_52px),linear-gradient(106deg,#e9bc8c,#f5d5b8_35%,#c8784c_73%,#a75233)] sm:h-12" />
  </footer>;
}
