"use client";

import { useEffect, useState } from "react";
import { animate } from "framer-motion";
import { formatLKR } from "@/lib/format";

export function AnimatedAmount({
  value,
  prefix = "",
  className = "",
}: {
  value: number;
  prefix?: string;
  className?: string;
}) {
  const [display, setDisplay] = useState(value);

  useEffect(() => {
    const controls = animate(0, value, {
      duration: 0.45,
      ease: "easeOut",
      onUpdate(latest) {
        setDisplay(latest);
      },
    });
    return () => controls.stop();
  }, [value]);

  return (
    <span className={`money-mono ${className}`}>
      {prefix}
      {formatLKR(display)}
    </span>
  );
}
