import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowUpRight";
import { CalendarBlankIcon } from "@phosphor-icons/react/dist/ssr/CalendarBlank";
import { ChartBarIcon } from "@phosphor-icons/react/dist/ssr/ChartBar";
import { GearSixIcon } from "@phosphor-icons/react/dist/ssr/GearSix";
import { VisitLogo } from "./visit-logo";
import { SignOut } from "./workspace-controls";

const roleLabels = { admin: "Agency admin", office: "Office staff", caregiver: "Caregiver" };

export function OfficeShell({ agency, userName, page, children }: {
  agency?: { id: string; name: string; role: keyof typeof roleLabels };
  userName: string;
  page: "visits" | "settings" | "reports";
  children: ReactNode;
}) {
  const query = agency ? `?agency=${agency.id}` : "";
  const role = agency?.role;
  const navigation = [
    { path: "visits", label: role === "caregiver" ? "Your visits" : "Visits", icon: CalendarBlankIcon },
    ...(role === "office" || role === "admin" ? [{ path: "reports", label: "Reports", icon: ChartBarIcon }] : []),
    ...(role === "admin" ? [{ path: "settings", label: "Settings", icon: GearSixIcon }] : []),
  ];
  const initials = userName.trim().split(/\s+/).slice(0, 2).map((name) => name.charAt(0)).join("").toUpperCase();

  return <div className="grid h-dvh grid-rows-[auto_minmax(0,1fr)] overflow-hidden bg-[#f8f6f2] lg:grid-cols-[220px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] xl:grid-cols-[234px_minmax(0,1fr)]">
    <a href="#workspace-main" className="sr-only z-50 rounded-lg bg-surface px-4 py-2 font-semibold text-primary focus:not-sr-only focus:fixed focus:left-3 focus:top-3">Skip to workspace</a>
    <aside aria-label="Workspace sidebar" className="border-b border-[#e8ddd1] bg-[#fffcf8] lg:flex lg:min-h-0 lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0 lg:border-[#3e3630] lg:bg-[#27211d] lg:text-[#fff7ed]">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 px-4 py-3 sm:px-6 lg:block lg:px-4 lg:py-6">
        <Link href="/" className="inline-flex items-center gap-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary lg:rounded-lg lg:focus-visible:outline-[#f4ba91]">
          <VisitLogo />
        </Link>
        <div className="lg:hidden"><SignOut /></div>
        <p className="w-full truncate text-xs font-medium text-muted lg:mt-6 lg:w-auto lg:rounded-lg lg:border lg:border-[#52453b] lg:bg-[#322923] lg:px-3 lg:py-2.5 lg:text-[#ead9cd]" title={agency?.name}>
          {agency?.name ?? "Workspace"}
        </p>
      </div>

      <nav id="workspace-navigation" aria-label="Workspace" className="flex flex-wrap gap-1 px-3 pb-3 sm:px-5 lg:block lg:space-y-1 lg:px-3 lg:pb-0">
        {navigation.map(({ path, label, icon: Icon }) => <Link key={path} href={`/office/${path}${query}`}
          aria-current={page === path ? "page" : undefined}
          className={`flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary lg:gap-2.5 lg:focus-visible:outline-[#f4ba91] ${page === path
            ? "bg-attention text-attention-foreground lg:bg-[#493126] lg:text-[#ffdcc4]"
            : "text-muted hover:bg-canvas hover:text-ink lg:text-[#e0d1c6] lg:hover:bg-[#372d27] lg:hover:text-white"}`}>
          <Icon size={18} className="shrink-0" aria-hidden /> {label}
        </Link>)}
        <Link href="/" className="flex min-h-10 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted hover:bg-canvas hover:text-ink focus-visible:outline-2 focus-visible:outline-primary lg:gap-2.5 lg:text-[#e0d1c6] lg:hover:bg-[#372d27] lg:hover:text-white lg:focus-visible:outline-[#f4ba91]">
          <ArrowUpRightIcon size={18} className="shrink-0" aria-hidden /> <span>Back to home</span>
        </Link>
      </nav>

      <div className="mt-auto hidden border-t border-[#433931] p-4 lg:block">
        <div className="mb-3 flex items-center gap-2.5">
          <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#473932] text-xs font-semibold text-[#f5d2bc]">{initials}</span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{userName}</p>
            {role && <p className="mt-0.5 text-xs text-[#d0bfb3]">{roleLabels[role]}</p>}
          </div>
        </div>
        <SignOut inSidebar />
      </div>
    </aside>
    {children}
  </div>;
}
