// Kusuka's boho decorations and logo mark.
// Colour comes from the text colour (e.g. className="text-caramel"),
// position from Tailwind classes (e.g. "absolute right-6 top-24").

type DecorProps = { className?: string };

const BLOBS = [
  "M60,-58C76,-42,86,-21,84,-1C82,19,68,38,51,54C34,70,17,83,-5,88C-27,93,-54,90,-69,74C-84,58,-87,29,-84,3C-81,-23,-72,-46,-55,-62C-38,-78,-19,-87,1,-88C21,-89,43,-74,60,-58Z",
  "M54,-66C70,-52,82,-34,86,-14C90,6,86,28,74,46C62,64,42,78,20,84C-2,90,-26,88,-46,78C-66,68,-82,50,-87,29C-92,8,-86,-16,-74,-36C-62,-56,-44,-72,-23,-80C-2,-88,22,-88,38,-80C46,-76,48,-72,54,-66Z",
];

export function Blob({
  size = 300,
  variant = 0,
  className = "",
}: DecorProps & { size?: number; variant?: 0 | 1 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="-100 -100 200 200"
      aria-hidden="true"
      className={className}
    >
      <path d={BLOBS[variant]} fill="currentColor" />
    </svg>
  );
}

export function Sparkle({
  size = 30,
  className = "",
}: DecorProps & { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M12 0C12.9 7.6 16.4 11.1 24 12C16.4 12.9 12.9 16.4 12 24C11.1 16.4 7.6 12.9 0 12C7.6 11.1 11.1 7.6 12 0Z"
        fill="currentColor"
      />
    </svg>
  );
}

export function Swirl({
  width = 250,
  className = "",
}: DecorProps & { width?: number }) {
  return (
    <svg
      width={width}
      height={Math.round(width * 0.56)}
      viewBox="0 0 160 90"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M4 70 C 40 10, 74 12, 62 44 S 30 82, 70 80 S 130 50, 156 20"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Sprig({
  height = 200,
  leafFill = "transparent",
  className = "",
}: DecorProps & { height?: number; leafFill?: string }) {
  const leaves = [0, 1, 2, 3, 4].map((i) => {
    const cx = 30 + (i % 2 ? 9 : -9);
    const cy = 100 - i * 18;
    return (
      <ellipse
        key={i}
        cx={cx}
        cy={cy}
        rx={6}
        ry={13}
        transform={`rotate(${i % 2 ? 35 : -35} ${cx} ${cy})`}
        fill={leafFill}
        stroke="currentColor"
        strokeWidth={1.4}
      />
    );
  });
  return (
    <svg
      width={Math.round(height * 0.6)}
      height={height}
      viewBox="0 0 60 120"
      aria-hidden="true"
      className={className}
    >
      <path
        d="M30 118 C 29 84, 33 44, 30 6"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        strokeLinecap="round"
      />
      {leaves}
    </svg>
  );
}

// Logo A: a braid drawn as interlocking leaves.
export function BraidMark({
  width = 80,
  leafFill = "transparent",
  className = "",
}: DecorProps & { width?: number; leafFill?: string }) {
  const rows = [0, 1, 2, 3, 4];
  return (
    <svg
      width={width}
      height={Math.round((width * 114) / 60)}
      viewBox="0 0 60 114"
      aria-hidden="true"
      className={className}
    >
      {rows.map((i) => {
        const y = 16 + i * 15;
        return (
          <g key={i}>
            <ellipse
              cx={24}
              cy={y}
              rx={8}
              ry={14}
              transform={`rotate(-32 24 ${y})`}
              fill={leafFill}
              stroke="currentColor"
              strokeWidth={2.2}
            />
            <ellipse
              cx={36}
              cy={y + 7}
              rx={8}
              ry={14}
              transform={`rotate(32 36 ${y + 7})`}
              fill={leafFill}
              stroke="currentColor"
              strokeWidth={2.2}
            />
          </g>
        );
      })}
      <path
        d="M30 92 C 28 100, 22 104, 18 110 M30 92 C 32 100, 38 104, 42 110"
        fill="none"
        stroke="currentColor"
        strokeWidth={2.2}
        strokeLinecap="round"
      />
    </svg>
  );
}
