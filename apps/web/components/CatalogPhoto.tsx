import { useState } from "react";
import { type Product, problem } from "./client";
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
              onClick={() => {
                setIndex(i);
                setZoom(false);
              }}
              aria-pressed={index === i}
            >
              {i === 0 ? "Overview" : v.label}
            </button>
          ))}
        </div>
      )}
      <button
        onClick={async () => {
          const url = new URL("/", location.origin);
          url.searchParams.set("product", p.product_code);
          url.searchParams.set("variant", p.sku);
          try {
            await navigator.clipboard.writeText(url.href);
            setMessage("Variant link copied.");
          } catch {
            setMessage(url.href);
          }
        }}
      >
        Copy variant link
      </button>
      <small role="status">{message}</small>
    </section>
  );
}
