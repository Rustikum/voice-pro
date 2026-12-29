import type { SVGProps } from "react";

export function Logo(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      {...props}
    >
      {/* Капсула микрофона */}
      <rect x="11" y="4" width="10" height="16" rx="5" fill="currentColor" />

      {/* Точка-индикатор записи */}
      <circle cx="16" cy="10" r="1.6" fill="#fff" fillOpacity="0.9" />

      {/* Дуга-подставка */}
      <path
        d="M7.5 15.5a8.5 8.5 0 0 0 17 0"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Ножка */}
      <path
        d="M16 24v4"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />

      {/* Основание */}
      <path
        d="M11.5 28h9"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}