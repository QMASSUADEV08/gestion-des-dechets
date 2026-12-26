import { useId } from "react";

export default function BrandMark({ small = false, className = "" }) {
  const gradientId = useId().replaceAll(":", "");
  return <span className={`brand-mark${small ? " brand-mark-small" : ""}${className ? ` ${className}` : ""}`} aria-hidden="true">
    <svg className="logo-glyph" viewBox="0 0 48 48" fill="none">
      <defs><linearGradient id={gradientId} x1="8" y1="8" x2="41" y2="41" gradientUnits="userSpaceOnUse"><stop stopColor="#159447"/><stop offset=".58" stopColor="#77BD37"/><stop offset="1" stopColor="#E1D91C"/></linearGradient></defs>
      <path d="M10.1 31.2a17 17 0 0 1 27-18.4" stroke={`url(#${gradientId})`} strokeWidth="3.8" strokeLinecap="round"/>
      <path d="m32.1 9.6 7.2 1.7-1.4 7.1" stroke={`url(#${gradientId})`} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M37.8 20a17 17 0 0 1-27.1 18.1" stroke={`url(#${gradientId})`} strokeWidth="3.8" strokeLinecap="round"/>
      <path d="m15.7 41.1-7.2-1.6 1.5-7.2" stroke={`url(#${gradientId})`} strokeWidth="3.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M17.4 20.8h13.2l-1.4 17H18.8l-1.4-17Z" stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinejoin="round"/>
      <path d="M15.3 18.4h17.4v3.4H15.3zM21.3 17.8a2.7 2.7 0 0 1 5.4 0" stroke={`url(#${gradientId})`} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M21.3 25v8m6-8v8" stroke={`url(#${gradientId})`} strokeWidth="2.5" strokeLinecap="round"/>
    </svg>
  </span>;
}
