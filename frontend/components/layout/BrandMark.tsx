import Image from "next/image";
import { resolveBrandIcon } from "@/lib/journal";
import { getAssetUrl } from "@/lib/utils";

export function BrandMark({ logo }: { logo?: string }) {
  return (
    <Image
      className="brand-mark object-contain"
      src={getAssetUrl(resolveBrandIcon(logo))}
      width={36}
      height={36}
      unoptimized
      alt=""
    />
  );
}
