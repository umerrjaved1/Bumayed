/** Spec tiles — labels/values resolved by the caller (server). */
export function SpecList({ specs }: { specs: { label: string; value: string }[] }) {
  return (
    <dl className="grid overflow-hidden rounded-xl border sm:grid-cols-2">
      {specs.map((s) => (
        <div
          key={s.label}
          className="flex items-center justify-between gap-4 border-b px-4 py-3 text-sm last:border-b-0 sm:[&:nth-last-child(2):nth-child(odd)]:border-b-0 sm:odd:border-e"
        >
          <dt className="text-muted-foreground">{s.label}</dt>
          <dd className="truncate text-end font-semibold tabular-nums">
            {s.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
