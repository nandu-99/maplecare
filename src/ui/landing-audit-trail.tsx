"use client";

import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { MotionConfig, motion } from "motion/react";
import { replacement, revision, validAck } from "./demo-visit";

const events = [
  { ...replacement, description: "Eleanor’s assignment changed to Jordan Bell." },
  { ...revision, description: "Version 2 replaced the front entrance with the side entrance." },
  { time: "8:41", label: "Earlier acknowledgment rejected", description: "An offline response referred to version 1." },
  { ...validAck, description: "The office now sees the visit as ready." },
];

export function LandingAuditTrail() {
  return <MotionConfig reducedMotion="user">
    <div className="min-w-0 rounded-[20px] border border-[#f3d0b653] bg-[#eed1ba15] p-1.5 shadow-[0_20px_54px_-22px_#140c0a,inset_0_1px_0_#ffe2c42b] sm:p-2">
      <div className="rounded-[14px] border border-[#745944] bg-[#30251e] p-4 sm:p-5">
        <div className="flex items-center justify-between gap-2 border-b border-[#634a3a] pb-3">
          <p className="text-sm font-semibold">Eleanor’s visit timeline</p>
          <span className="rounded-md bg-[#3c5343] px-2 py-1 text-xs font-medium text-[#d9f4dc]">Ready</span>
        </div>
        <ol className="mt-2 divide-y divide-[#4f3e33]">
          {events.map(({ time, label, description }, index) => <motion.li key={time}
            initial={{ opacity: 0.45, x: -9 }} whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true, amount: 0.7 }} transition={{ duration: 0.5, delay: index * 0.1 }}
            className="grid grid-cols-[34px_1fr] gap-2 py-2.5 text-xs sm:grid-cols-[44px_1fr]">
            <span className="text-[#cdb4a3] tabular-nums">{time}</span>
            <div>
              <span className="flex items-center gap-1.5 font-semibold">{label}
                {index === events.length - 1 && <CheckCircleIcon size={14} className="text-[#bfe7c5]" weight="fill" aria-hidden />}</span>
              <p className="mt-0.5 leading-relaxed text-[#ddc8b9]">{description}</p>
            </div>
          </motion.li>)}
        </ol>
      </div>
    </div>
  </MotionConfig>;
}
