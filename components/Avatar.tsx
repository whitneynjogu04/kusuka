// Round profile photo, or the braider's initial if there's no photo yet.
export function Avatar({ url, name, size = 56 }: { url: string | null; name: string; size?: number }) {
  const style = { width: size, height: size };
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt={name} style={style} className="flex-none rounded-full border-2 border-card object-cover shadow-sm" />;
  }
  return (
    <div style={style} className="flex flex-none items-center justify-center rounded-full bg-latte font-display text-xl font-semibold text-cocoa">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}
