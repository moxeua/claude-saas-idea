import qrcode from "qrcode-generator";

/** A QR code as one path, so it prints sharply at any size. */
export function QrCode({ text, className, label }: { text: string; className?: string; label: string }) {
  const code = qrcode(0, "M");
  code.addData(text);
  code.make();
  const n = code.getModuleCount();
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) d += `M${x + 4} ${y + 4}h1v1h-1z`;
  return (
    <svg viewBox={`0 0 ${n + 8} ${n + 8}`} className={className} role="img" aria-label={label} shapeRendering="crispEdges">
      <path d={`M0 0h${n + 8}v${n + 8}H0z`} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}
