"use client";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api, problem } from "../../../../components/client";
type Slip = {
  id: string;
  message: string;
  items: { sku: string; name: string; quantity: number }[];
};
export default function GiftSlip() {
  const { id } = useParams<{ id: string }>();
  const [slip, setSlip] = useState<Slip | null>(null),
    [error, setError] = useState("");
  useEffect(() => {
    void api<Slip>("/shop/staff/gift-slip/" + encodeURIComponent(id))
      .then(setSlip)
      .catch((e) => setError(problem(e)));
  }, [id]);
  return (
    <main className="staff gift-slip">
      <p>Fieldwork Supply</p>
      <h1>Gift slip</h1>
      {error && <p role="alert">{error}</p>}
      {slip && (
        <>
          <p>Order {slip.id.slice(0, 8)}</p>
          <p className="gift-message">{slip.message}</p>
          <ul>
            {slip.items.map((i) => (
              <li key={i.sku}>
                {i.quantity} × {i.name} · {i.sku}
              </li>
            ))}
          </ul>
          <button onClick={() => window.print()}>Print gift slip</button>
        </>
      )}
    </main>
  );
}
