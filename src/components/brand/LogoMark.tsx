import { cn } from "@/lib/utils";

interface LogoMarkProps {
  size?: number;
  className?: string;
}

export function LogoMark({ size = 32, className }: LogoMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={cn("shrink-0", className)}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id="kanakku-emerald-react"
          x1="10"
          y1="52"
          x2="54"
          y2="12"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#10B981" />
          <stop offset="100%" stopColor="#34D399" />
        </linearGradient>
      </defs>
      <path
        d="M10 22C10 19.8 11.8 18 14 18H27C29.8 18 32 20.2 32 23V50C29.5 47.6 26.2 46.5 22.5 46.5H14C11.8 46.5 10 44.7 10 42.5V22Z"
        fill="url(#kanakku-emerald-react)"
        fillOpacity="0.22"
        stroke="url(#kanakku-emerald-react)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M54 22C54 19.8 52.2 18 50 18H37C34.2 18 32 20.2 32 23V50C34.5 47.6 37.8 46.5 41.5 46.5H50C52.2 46.5 54 44.7 54 42.5V22Z"
        fill="url(#kanakku-emerald-react)"
        fillOpacity="0.22"
        stroke="url(#kanakku-emerald-react)"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M32 48V13M32 13L21 24M32 13L43 24"
        stroke="url(#kanakku-emerald-react)"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48" cy="12" r="3.5" fill="#F59E0B" />
    </svg>
  );
}
