import { Link2 } from "lucide-react";
import { useState } from "react";
import { type Product, gearLink } from "./client";
export function CatalogPhoto({ product: p }: { product: Product }) {
  const [index, setIndex] = useState(0),
    [zoom, setZoom] = useState(false),
    [message, setMessage] = useState("");
  const photos = [
      { image: p.image, label: p.name + " in " + p.color },
      ...(p.gallery ?? []),
    ],
    photo = photos[index] ?? photos[0];
  return (
    <section className="product-gallery">
      <button
        className={zoom ? "zoomed" : ""}
        onClick={() => setZoom(!zoom)}
        aria-pressed={zoom}
        aria-label={zoom ? "Reduce photo" : "Zoom photo"}
      >
        <img src={photo.image} alt={photo.label} />
      </button>
      {photos.length > 1 && (
        <div className="photo-choices">
          {photos.map((v, i) => (
            <button
              key={i}
              aria-label={i === 0 ? "Overview" : v.label}
              title={i === 0 ? "Overview" : v.label}
              onClick={() => {
                setIndex(i);
                setZoom(false);
              }}
              aria-pressed={index === i}
            >
              <img src={v.image} alt="" />
            </button>
          ))}
        </div>
      )}
      <button
        className="photo-share"
        aria-label="Copy variant link"
        title="Copy variant link"
        onClick={async () => {
          const url = new URL(gearLink(p), location.origin);
          try {
            await navigator.clipboard.writeText(url.href);
            setMessage("Variant link copied.");
          } catch {
            setMessage(url.href);
          }
        }}
      >
        <Link2 size={18} />
      </button>
      <small role="status">{message}</small>
    </section>
  );
}
