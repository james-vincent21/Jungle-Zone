export default function Avatar({ src, name = "", size = 64, className = "" }) {
  const initials = String(name)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0].toUpperCase())
    .join("");
  const style = { width: size, height: size };
  if (src && src !== "/default-avatar.png") {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={name} loading="lazy" style={style} className={`flex-shrink-0 rounded-full object-cover ${className}`} />;
  }
  return (
    <span style={style} className={`grid flex-shrink-0 place-items-center rounded-full bg-brandColor/15 font-semibold text-brandColor ${className}`}>
      {initials || "?"}
    </span>
  );
}
