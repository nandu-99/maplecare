export function VisitBackdrop() {
  return <>
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(180deg,#fff_0%,#fff_22%,#fff9f2_42%,#f6ddc8_100%)]" />
    <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 top-[39%] -z-10 bg-[repeating-linear-gradient(90deg,transparent_0,transparent_7px,#a9572412_7px,#a9572412_8px)] [mask-image:linear-gradient(transparent,black)]" />
  </>;
}
