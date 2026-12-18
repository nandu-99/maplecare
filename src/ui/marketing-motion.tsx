"use client";

import { MotionConfig, motion } from "motion/react";
import type { ReactNode } from "react";

export function MarketingReveal({ children, className }: { children: ReactNode; className?: string }) {
  return <MotionConfig reducedMotion="user">
    <motion.div className={className} initial={{ opacity: 0.82, y: 13 }} whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.16 }} transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  </MotionConfig>;
}

export function MarketingIntro({ children, className }: { children: ReactNode; className?: string }) {
  return <MotionConfig reducedMotion="user">
    <motion.div className={className} initial={{ opacity: 0.72, y: 10 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.62, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  </MotionConfig>;
}
