"use client";

import { createAuthClient } from "better-auth/react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { ArrowRightIcon } from "@phosphor-icons/react/dist/csr/ArrowRight";
import { EnvelopeSimpleIcon } from "@phosphor-icons/react/dist/csr/EnvelopeSimple";
import { EyeIcon } from "@phosphor-icons/react/dist/csr/Eye";
import { EyeSlashIcon } from "@phosphor-icons/react/dist/csr/EyeSlash";
import { LockSimpleIcon } from "@phosphor-icons/react/dist/csr/LockSimple";
import { control, solidButton } from "./visit-presentation";

const authClient = createAuthClient();
const inputClass = `${control} min-h-12 w-full rounded-xl border-[#e9dacd] bg-[#f6eee6] pl-11 text-base placeholder:text-[#77675a] sm:text-sm`;

const demoAccounts = [
  { name: "Pat", role: "Office", email: "pat@maplecare.example" },
  { name: "Maya", role: "Caregiver", email: "maya@maplecare.example" },
  { name: "Jordan", role: "Caregiver", email: "jordan@maplecare.example" },
];

export function SignInForm({ demoPassword }: { demoPassword?: string }) {
  const router = useRouter();
  const emailField = useRef<HTMLInputElement>(null);
  const passwordField = useRef<HTMLInputElement>(null);
  const submitButton = useRef<HTMLButtonElement>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  function fillDemo(email: string) {
    if (!demoPassword || !emailField.current || !passwordField.current) return;
    emailField.current.value = email;
    passwordField.current.value = demoPassword;
    setShowPassword(false);
    setMessage("");
    submitButton.current?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setMessage("");
    setPending(true);
    try {
      const result = await authClient.signIn.email({
        email: String(form.get("email")), password: String(form.get("password")),
      });
      if (result.error) {
        setMessage(result.error.message ?? "Unable to sign in.");
        return;
      }
      router.replace("/office/visits");
      router.refresh();
    } catch {
      setMessage("Unable to sign in. Try again.");
    } finally {
      setPending(false);
    }
  }

  return <form method="post" className="mt-7 grid gap-3" aria-busy={pending} onSubmit={submit}>
    <div className="relative">
      <label htmlFor="sign-in-email" className="sr-only">Email</label>
      <EnvelopeSimpleIcon size={19} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8a6b55]" />
      <input ref={emailField} id="sign-in-email" className={inputClass} type="email" name="email" autoComplete="username" placeholder="Email" required />
    </div>
    <div className="relative">
      <label htmlFor="sign-in-password" className="sr-only">Password</label>
      <LockSimpleIcon size={19} aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-[#8a6b55]" />
      <input ref={passwordField} id="sign-in-password" className={`${inputClass} pr-12`} type={showPassword ? "text" : "password"}
        name="password" autoComplete="current-password" placeholder="Password" required />
      <button type="button" aria-label={showPassword ? "Hide password" : "Show password"}
        onClick={() => setShowPassword(!showPassword)}
        className="absolute right-0.5 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-lg text-[#8a6b55] hover:text-primary focus-visible:outline-2 focus-visible:outline-primary">
        {showPassword ? <EyeSlashIcon size={19} aria-hidden /> : <EyeIcon size={19} aria-hidden />}
      </button>
    </div>
    {message && <p role="alert" className="rounded-lg border border-[#f0d7c3] bg-attention px-3 py-2 text-sm text-attention-foreground">{message}</p>}
    <button ref={submitButton} type="submit" className={`${solidButton} mt-2 min-h-12 w-full rounded-xl shadow-[inset_0_1px_0_#ffffff35,0_5px_10px_-6px_#8e3409]`} disabled={pending}>
      {pending ? "Signing in…" : "Sign in"} <ArrowRightIcon size={16} aria-hidden />
    </button>
    {demoPassword && <fieldset className="mt-3 min-w-0 border-t border-[#e9d9cb] pt-3">
      <legend className="pr-2 text-xs font-semibold text-muted">Demo credentials</legend>
      <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
        {demoAccounts.map(({ name, role, email }) => <button key={email} type="button" disabled={pending}
          onClick={() => fillDemo(email)}
          className="grid min-h-12 min-w-0 place-content-center rounded-lg border border-[#e9dacd] bg-white/75 px-1 py-1.5 text-center text-xs hover:border-[#d3ab8e] hover:bg-attention focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-50">
          <span className="font-semibold">{name}</span>
          <span className="text-[11px] text-muted">{role}</span>
        </button>)}
      </div>
    </fieldset>}
  </form>;
}
