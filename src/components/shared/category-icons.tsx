import type { ComponentType, SVGProps } from "react";
import type { VehicleCategoryCode } from "@/modules/listings/types";

export type CategoryIcon = ComponentType<SVGProps<SVGSVGElement>>;

/** Solid shapes in the text colour with gold details, drawn on a 24px grid. */
function Glyph({ children, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" {...props}>
      {children}
    </svg>
  );
}

const GOLD = "var(--accent)";

function CarIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Glyph {...props}>
      <rect x="2.5" y="16" width="4.5" height="5" rx="1.3" />
      <rect x="17" y="16" width="4.5" height="5" rx="1.3" />
      <path
        fillRule="evenodd"
        d="M7 3.5h10c1 0 1.8.6 2.1 1.5l1.5 4.3c.8.5 1.4 1.4 1.4 2.4v5.1c0 .7-.5 1.2-1.2 1.2H3.2c-.7 0-1.2-.5-1.2-1.2v-5.1c0-1 .6-1.9 1.4-2.4L4.9 5c.3-.9 1.1-1.5 2.1-1.5Zm.3 2.2L6 9.2h12l-1.3-3.5H7.3Z"
      />
      <circle cx="6" cy="13.3" r="1.6" fill={GOLD} />
      <circle cx="18" cy="13.3" r="1.6" fill={GOLD} />
    </Glyph>
  );
}

function MotorcycleIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Glyph {...props}>
      <g fill="none" stroke="currentColor" strokeWidth="2.1">
        <circle cx="5.3" cy="16.2" r="3.7" />
        <circle cx="18.7" cy="16.2" r="3.7" />
        <path d="M18.7 16.2 15 5.6h-2.6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <path d="M1.6 9.3c2.3-.7 4.6-.5 6.6.7 1.3-1.7 5.2-2.3 7.6-.8l1 3.1-3.6 4.9H9.6L7.7 13C5.9 11.3 3.8 10.9 1.9 11.2Z" />
      <circle cx="5.3" cy="16.2" r="1.35" fill={GOLD} />
      <circle cx="18.7" cy="16.2" r="1.35" fill={GOLD} />
    </Glyph>
  );
}

function BoatIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Glyph {...props}>
      <path d="M10.2 6.6 11.3 3.8h4.2l1.7 2.8ZM5.2 12.2 7.6 7.8h10.2l2.7 4.4Z" />
      <rect x="8.6" y="9.3" width="8.4" height="1.5" rx=".5" fill={GOLD} />
      <path d="M1 13.4h22l-2.2 4.3c-.4.8-1.2 1.3-2.1 1.3H5.6c-.9 0-1.7-.5-2.1-1.3Z" />
      <path
        d="M2.5 21.3c1.6 0 1.6-.9 3.2-.9s1.6.9 3.2.9 1.6-.9 3.1-.9 1.6.9 3.2.9 1.6-.9 3.2-.9 1.6.9 3.1.9"
        fill="none"
        stroke={GOLD}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </Glyph>
  );
}

function PlateIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Glyph {...props}>
      <path
        fillRule="evenodd"
        d="M3.5 5.5h17A2.5 2.5 0 0 1 23 8v8a2.5 2.5 0 0 1-2.5 2.5h-17A2.5 2.5 0 0 1 1 16V8a2.5 2.5 0 0 1 2.5-2.5ZM10 8.7v1.9h2.5l-2 4.7h2.1l2.1-5v-1.6Zm6 0v1.9h2.5l-2 4.7h2.1l2.1-5v-1.6Z"
      />
      <rect x="3.2" y="8.7" width="4.6" height="6.6" rx="1" fill={GOLD} />
    </Glyph>
  );
}

function PropertyIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Glyph {...props}>
      <path
        fillRule="evenodd"
        d="M11.1 2.6a1.5 1.5 0 0 1 1.8 0l9 7c.5.4.6 1.1.2 1.6s-1.1.6-1.6.2l-.5-.4v8.8c0 .7-.5 1.2-1.2 1.2H5.2c-.7 0-1.2-.5-1.2-1.2V11l-.5.4c-.5.4-1.2.3-1.6-.2s-.3-1.2.2-1.6ZM9.5 21h5v-6.3c0-.6-.4-1-1-1h-3c-.6 0-1 .4-1 1Z"
      />
      <rect x="9.5" y="13.7" width="5" height="7.3" rx=".9" fill={GOLD} />
      <circle cx="12" cy="9.3" r="1.5" fill={GOLD} />
    </Glyph>
  );
}

function MobileNumberIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <Glyph {...props}>
      <path d="M6 1.5h8.6c.5 0 1 .2 1.4.6l3.400 3.400c.4.4.6.9.6 1.4V20a2.5 2.5 0 0 1-2.5 2.5H6A2.5 2.5 0 0 1 3.500 20V4A2.500 2.500 0 0 1 6 1.500Z" />
      <rect x="7" y="9.5" width="10" height="9" rx="1.6" fill={GOLD} />
      <path d="M10.3 9.5v9M13.700 9.500v9M7 14h10" stroke="currentColor" strokeWidth="1" />
    </Glyph>
  );
}

/** One icon per category, shared by navigation, tabs, tiles and placeholders. */
export const CATEGORY_ICONS: Record<VehicleCategoryCode, CategoryIcon> = {
  cars: CarIcon,
  motorcycles: MotorcycleIcon,
  boats: BoatIcon,
  plates: PlateIcon,
  property: PropertyIcon,
  "mobile-numbers": MobileNumberIcon,
};
