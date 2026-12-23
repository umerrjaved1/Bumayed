import Image, { getImageProps } from "next/image";
import { CATEGORY_ICONS } from "@/components/shared/category-icons";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import type { VehicleCategoryCode } from "@/modules/listings/types";

export type BannerStop = {
  key: VehicleCategoryCode;
  href: string;
  /** Category name. */
  name: string;
  /** "The first car": leads on wide screens when given. */
  moment?: string;
  /** "42 ads", left out when there are none. */
  ads?: string;
};

/** Centre of each subject in the wide photos, from the left edge. */
const PLACE: Record<
  "day" | "night",
  // The photos have no subject for mobile numbers, so it has no banner stop.
  Partial<Record<VehicleCategoryCode, string>>
> = {
  day: {
    cars: "15%",
    motorcycles: "32.5%",
    plates: "48.5%",
    boats: "68%",
    property: "87%",
  },
  night: {
    cars: "13.5%",
    motorcycles: "32%",
    plates: "50%",
    boats: "68.5%",
    property: "86.5%",
  },
};

/** When each element of the entrance starts. */
const delay = (seconds: number) =>
  ({ "--delay": `${seconds}s` }) as React.CSSProperties;

/**
 * The daytime photo comes in two shapes, and the browser downloads only the
 * one that fits: tall for phones and tablets, wide for desktops.
 */
function DayPhoto() {
  const common = { alt: "", sizes: "100vw", quality: 85 } as const;
  const {
    props: { srcSet: wide },
  } = getImageProps({
    ...common,
    src: "/brand/banner-day-wide.webp",
    width: 3840,
    height: 1626,
  });
  const { props: tall } = getImageProps({
    ...common,
    src: "/brand/banner-day-tall.webp",
    width: 2160,
    height: 3840,
  });

  return (
    <picture>
      <source media="(min-width: 64rem)" srcSet={wide} sizes="100vw" />
      <img
        {...tall}
        alt=""
        loading="eager"
        fetchPriority="high"
        className="banner-camera absolute inset-0 size-full object-cover object-[50%_58%] lg:object-bottom"
      />
    </picture>
  );
}

/**
 * Brand banner: the UAE waterfront with everything sold here, by day or by
 * night. The photos hold no text; all words are real, so they translate and
 * stay readable. By day the words sit in the sky at every size. By night small
 * screens stack them above the photo, which is swiped sideways.
 */
export function BrandBanner({
  scene,
  badge,
  title,
  titleAccent,
  subtitle,
  cta,
  stops,
}: {
  scene: "day" | "night";
  /** Short live fact above the headline. */
  badge?: string;
  title: string;
  /** Second half of the headline, in gold. */
  titleAccent?: string;
  subtitle: string;
  cta: string;
  stops: BannerStop[];
}) {
  const night = scene === "night";

  return (
    <section
      className={cn(
        "relative overflow-hidden",
        night
          ? "bg-[linear-gradient(180deg,#05234b,#2f4a7e_62%,#1c243a_85%)] text-white lg:bg-[#1c243a] lg:bg-none"
          : "bg-[#fef8f1] text-ink",
      )}
    >
      {/* ---------- Words ---------- */}
      <div
        className={cn(
          "z-10",
          night
            ? "relative lg:absolute lg:inset-x-0 lg:top-0"
            : "absolute inset-x-0 top-0",
        )}
      >
        <div className="container-page pt-7 lg:pt-[2.2vw]">
          <div
            className={cn(
              "text-center",
              // The day skyline is tallest right of centre, in both languages.
              !night && "lg:mr-auto lg:w-[64%] lg:text-start",
            )}
          >
            {badge && (
              <p
                className={cn(
                  "banner-rise inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-sm font-semibold ring-1 backdrop-blur-sm",
                  night
                    ? "bg-white/10 ring-white/25"
                    : "bg-white/75 shadow-raised ring-black/5",
                )}
              >
                <span aria-hidden className="relative flex size-2">
                  <span className="absolute inset-0 rounded-full bg-emerald-500 opacity-60 motion-safe:animate-ping" />
                  <span className="relative size-2 rounded-full bg-emerald-500" />
                </span>
                {badge}
              </p>
            )}
            <h1
              style={delay(0.08)}
              className="banner-rise mt-3 font-heading text-[2rem] leading-[1.12] font-extrabold tracking-tight text-balance sm:text-5xl lg:text-[clamp(2.75rem,4.1vw,3.85rem)] rtl:leading-[1.4]"
            >
              {title}
              {titleAccent && (
                <>
                  {" "}
                  <span className="text-accent max-lg:block">
                    {titleAccent}
                  </span>
                </>
              )}
            </h1>
            <p
              style={delay(0.16)}
              className="banner-rise mt-2 text-base opacity-90 sm:text-lg lg:text-xl"
            >
              {subtitle}
            </p>
            <div style={delay(0.24)} className="banner-rise mt-4">
              <Button
                variant="accent"
                size="xl"
                render={<Link href="/dashboard/listings/new" />}
              >
                {cta}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* ---------- Photo; never mirrored ---------- */}
      <div
        dir="ltr"
        className="scrollbar-none overflow-x-auto overflow-y-hidden"
      >
        <div
          className={cn(
            "relative overflow-hidden lg:h-[min(42.35vw,max(46rem,35vw))] lg:min-w-0",
            night
              ? "h-[15rem] min-w-[48rem] max-lg:[mask-image:linear-gradient(transparent,#000_35%)] sm:h-[20rem]"
              : "h-[min(max(177.78vw,38rem),52rem)]",
          )}
        >
          {night ? (
            <Image
              src="/brand/banner-night.webp"
              alt=""
              fill
              preload
              quality={85}
              sizes="(min-width: 48rem) 100vw, 48rem"
              className="banner-camera object-cover object-bottom [clip-path:inset(0_0_2px)]"
            />
          ) : (
            <DayPhoto />
          )}
          {/* A slow pass of light across the scene */}
          <div
            aria-hidden
            className={cn(
              "banner-sweep pointer-events-none absolute inset-y-0 left-0 w-1/3",
              night ? "opacity-40" : "opacity-100",
            )}
          />
          <div
            className={cn(
              "absolute inset-x-0 -bottom-px bg-linear-to-t from-5%",
              night ? "h-1/6 from-[#1c243a]" : "h-1/4 from-[#fef8f1] lg:h-1/6",
            )}
          />
        </div>
      </div>

      {/* ---------- Categories: a row on phones, under their subject on wide screens ---------- */}
      <div className={cn("relative pb-20 lg:mt-0", night ? "-mt-5" : "-mt-36")}>
        {night && (
          <div
            aria-hidden
            className="absolute inset-x-[2.5%] top-5 h-0.5 bg-accent lg:top-auto lg:bottom-[8.75rem]"
          />
        )}
        <ul className="relative grid auto-cols-fr grid-flow-col px-1 lg:static lg:block lg:px-0">
          {stops.map(({ key, href, name, moment, ads }, index) => {
            const Icon = CATEGORY_ICONS[key];
            return (
              <li
                key={key}
                style={{ "--place": PLACE[scene][key] } as React.CSSProperties}
                className="lg:absolute lg:bottom-[4.25rem] lg:left-(--place) lg:w-44 lg:-translate-x-1/2"
              >
                <Link
                  href={href}
                  style={delay(0.3 + index * 0.07)}
                  className="banner-rise group flex flex-col items-center rounded-lg text-center lg:h-[5.75rem]"
                >
                  <span
                    className={cn(
                      "grid size-10 shrink-0 place-items-center rounded-full bg-ink text-white transition-transform group-hover:scale-110",
                      night
                        ? "ring-2 ring-accent"
                        : "shadow-raised ring-4 ring-white",
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  {moment && (
                    <span className="mt-1.5 hidden font-heading text-base leading-snug font-bold group-hover:underline lg:block">
                      {moment}
                    </span>
                  )}
                  <span
                    className={cn(
                      "mt-1.5 flex min-h-8 items-center font-heading text-xs leading-tight font-bold group-hover:underline sm:min-h-0 sm:text-sm lg:text-base lg:leading-snug",
                      moment && "lg:hidden",
                    )}
                  >
                    {name}
                  </span>
                  <span className="text-xs leading-tight tabular-nums opacity-80 lg:text-sm">
                    {moment && (
                      <span className="hidden lg:inline">
                        {name}
                        {ads && " · "}
                      </span>
                    )}
                    {ads}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
