import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/ssr/ArrowRight";
import { SignInForm } from "@/ui/sign-in-form";
import { VisitLogo, VisitMark } from "@/ui/visit-logo";

export const metadata: Metadata = { title: "Sign in | First Visit Readiness" };
export const dynamic = "force-dynamic";

export default function SignInPage() {
  const demoPassword = process.env.ENABLE_DEMO_LOGIN === "true" ? process.env.DEMO_PASSWORD : undefined;
  return <div className="relative isolate flex min-h-dvh flex-col overflow-clip bg-[#efe4da]">
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
      <Image src="/sign-in-sky.webp" alt="" fill sizes="100vw" loading="eager" className="object-cover object-[center_64%] opacity-45 saturate-[0.6]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,#fffdfae8,transparent_65%,#f9f1e72e)]" />
      <div className="absolute inset-x-0 top-[40%] h-full [mask-image:linear-gradient(black_25%,transparent_72%)]">
        <div className="absolute left-1/2 aspect-square w-[max(720px,86vw)] -translate-x-1/2 rounded-full border border-[#fff8efab]" />
        <div className="absolute left-1/2 top-[8%] aspect-square w-[max(580px,72vw)] -translate-x-1/2 rounded-full border border-[#fff8ef87]" />
        <div className="absolute left-1/2 top-[16%] aspect-square w-[max(440px,58vw)] -translate-x-1/2 rounded-full border border-[#fff8ef57]" />
      </div>
    </div>
    <header className="border-b border-[#eaded2] bg-white/85">
      <div className="mx-auto flex min-h-[62px] max-w-[1510px] items-center justify-between gap-3 px-4 sm:px-8 lg:px-10">
        <Link href="/" className="inline-flex min-w-0 items-center gap-2 rounded-lg text-sm focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary sm:text-base">
          <VisitLogo />
        </Link>
        <Link href="/demo" className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-[#e7d8ca] bg-white/75 px-3 text-xs font-semibold transition-colors hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:text-sm">
          Try the demo <ArrowRightIcon size={14} aria-hidden />
        </Link>
      </div>
    </header>
    <main className="grid flex-1 place-items-center px-4 pb-12 pt-7 sm:px-8 sm:pb-[clamp(5rem,13vh,8rem)] sm:pt-9">
      <div className="w-full max-w-[420px] rounded-[28px] border border-white/90 bg-[linear-gradient(155deg,#fff2e0d9,#fff9f2ed_54%,#fffdf9f5)] px-6 py-8 shadow-[inset_0_0_0_1px_#ffffff60,0_22px_64px_-28px_#9e4e2a54,0_3px_10px_#9e4e2a14] backdrop-blur-xl sm:px-9 sm:py-10">
        <div aria-hidden className="mx-auto mb-5 grid size-14 place-items-center rounded-[18px] border border-white/90 bg-[#fffaf4] text-primary shadow-[0_7px_20px_-9px_#a844105e]">
          <VisitMark className="size-8" />
        </div>
        <h1 className="text-center font-display text-[2.1rem] font-semibold leading-none tracking-[-0.05em]">Sign in</h1>
        <SignInForm demoPassword={demoPassword} />
      </div>
    </main>
  </div>;
}
