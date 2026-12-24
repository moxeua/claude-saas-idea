"use client";
import { useRef, useState } from "react";
import { Button } from "./ui";

/** Makes a picture small in the browser, so nobody has to know what a kilobyte is. */
async function shrink(file: File, most: number): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, most / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  [canvas.width, canvas.height] = [Math.max(1, Math.round(image.width * scale)), Math.max(1, Math.round(image.height * scale))];
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  const clear = file.type === "image/png" || file.type === "image/webp" || file.type === "image/svg+xml";
  for (const q of [0.86, 0.72, 0.55, 0.4]) {
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, clear ? "image/webp" : "image/jpeg", q));
    if (blob && blob.size <= 380_000) return blob;
  }
  throw new Error("too big");
}
export function PictureField({ name = "picture", label, current, most = 1200 }: { name?: string; label: string; current: string | null; most?: number }) {
  const input = useRef<HTMLInputElement>(null);
  const [show, setShow] = useState<string | null>(null);
  const [error, setError] = useState("");
  const src = show ?? (current ? `/api/image/${current}` : null);
  return (
    <div>
      <p className="font-semibold">{label} <span className="font-normal text-muted">(optional)</span></p>
      <div className="mt-2 flex flex-wrap items-center gap-4">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {src && <img src={src} alt="" className="max-h-24 max-w-48 border border-line" />}
        <input ref={input} type="file" name={name} aria-label={label} accept="image/png,image/jpeg,image/webp" className="sr-only" tabIndex={-1} onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setError("");
          try {
            const small = await shrink(file, most);
            const list = new DataTransfer();
            list.items.add(new File([small], "picture", { type: small.type }));
            input.current!.files = list.files;
            setShow(URL.createObjectURL(small));
            input.current!.setCustomValidity("");
          } catch {
            // The form waits until another picture is chosen, so that nobody believes this one was saved.
            const text = "This picture could not be read. Use a JPG, PNG or WebP.";
            input.current!.value = "";
            input.current!.setCustomValidity(text);
            setShow(null);
            setError(text);
          }
        }} />
        <Button look="plain" size="sm" onClick={() => input.current?.click()}>{src ? "Change the picture" : "Choose a picture"}</Button>
        {error && <Button look="quiet" size="sm" onClick={() => { input.current?.setCustomValidity(""); setError(""); }}>Go on without it</Button>}
      </div>
      {error && <p role="alert" className="mt-1 text-sm font-semibold text-red-ink">{error}</p>}
    </div>
  );
}
