import Image from "next/image";
import { getAssetUrl } from "@/lib/utils";

export function BrandMark({ logo }: { logo?: string }) {
  if (logo)
    return (
      <Image
        className="brand-mark object-contain"
        src={getAssetUrl(logo)}
        width={36}
        height={36}
        unoptimized
        alt=""
      />
    );
  return (
    <svg
      className="brand-mark"
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 27V7l14 6v21L3 27Zm19 7V13l15-6v20l-15 7Z"
        fill="currentColor"
      />
      <path
        d="m7 15 4 5-4 2m19 2 7-3"
        stroke="var(--mark-detail)"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <circle cx="34" cy="6" r="4.3" fill="var(--journal-sun)" />
    </svg>
  );
}
