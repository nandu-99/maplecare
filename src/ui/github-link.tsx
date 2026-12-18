import { GithubLogoIcon } from "@phosphor-icons/react/dist/ssr/GithubLogo";

export function GitHubLink({ showLabel = false }: { showLabel?: boolean }) {
  return <a href="https://github.com/nandu-99/maplecare"
    aria-label="MapleCare on GitHub"
    className={`inline-flex items-center gap-1.5 rounded-md text-muted transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${showLabel
      ? "min-h-8 text-sm font-medium underline-offset-4 hover:underline"
      : "size-9 justify-center border border-line hover:bg-canvas"}`}>
    <GithubLogoIcon size={showLabel ? 17 : 19} aria-hidden />
    {showLabel && "GitHub"}
  </a>;
}
