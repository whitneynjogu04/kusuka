// this is the progressbar for the braider setup, qn, shoudli add them to the client profile
const STEPS = ["About", "Services", "Photos", "Hours"];

export function Steps({ current }: { current: number }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-4 gap-2.5">
        {STEPS.map((s, i) => (
          <div
            key={s}
            className={`h-1.5 rounded-full ${i < current ? "bg-cinnamon" : "bg-sand"}`}
          />
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2.5 text-xs text-mocha">
        {STEPS.map((s, i) => (
          <span
            key={s}
            className={i + 1 === current ? "font-semibold text-ink" : ""}
          >
            {i + 1} {s}
          </span>
        ))}
      </div>
    </div>
  );
}
