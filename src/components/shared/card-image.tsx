"use client";

import Image, { type ImageProps } from "next/image";
import { useOptionalListingView } from "@/components/shared/listing-view";

/** A card photo that asks for a larger file when the grid shows it large. */
export function CardImage({ sizes, alt, ...props }: ImageProps) {
  const view = useOptionalListingView()?.view;
  return (
    <Image
      {...props}
      alt={alt}
      sizes={view === "single" ? "(min-width: 1024px) 65vw, 100vw" : sizes}
    />
  );
}
