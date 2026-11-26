"use client";

import { motion } from "framer-motion";
import { Logo } from "./Logo";

export function LoginBrandLogo({
  markSize = 40,
  textClassName = "text-2xl",
}: {
  markSize?: number;
  textClassName?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
      className="relative inline-flex items-center"
    >
      <div
        className="pointer-events-none absolute -inset-3 rounded-full bg-emerald-500/15 blur-xl"
        aria-hidden="true"
      />
      <Logo
        markSize={markSize}
        textClassName={textClassName}
        className="relative"
      />
    </motion.div>
  );
}
