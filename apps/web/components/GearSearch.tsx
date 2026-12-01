import { useEffect, useRef, useState } from "react";
import { Search } from "lucide-react";
import { api, problem, type Product } from "./client";

type Suggestion = {
  kind: "product" | "category";
  label: string;
  value: string;
};
export function GearSearch({
  query,
  setQuery,
  onCategory,
  onProduct,
}: {
  query: string;
  setQuery: (q: string) => void;
  onCategory: (c: string) => void;
  onProduct: (p: Product) => void;
}) {
  const [focused, setFocused] = useState(false),
    [options, setOptions] = useState<Suggestion[]>([]),
    [error, setError] = useState("");
  const group = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let current = true;
    setOptions([]);
    setError("");
    if (!focused || !query.trim()) return;
    const timer = setTimeout(() => {
      api<Suggestion[]>(
        "/shop/suggestions?q=" + encodeURIComponent(query.trim()),
      )
        .then((v) => {
          if (current) setOptions(v);
        })
        .catch((e) => {
          if (current) setError(problem(e));
        });
    }, 180);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [query, focused]);
  async function choose(s: Suggestion) {
    setFocused(false);
    if (s.kind === "category") {
      setQuery("");
      onCategory(s.value);
      return;
    }
    try {
      const variants = await api<Product[]>(
        "/shop/product/" + encodeURIComponent(s.value),
      );
      if (!variants.length)
        throw new Error("This product is no longer available.");
      setQuery(s.label);
      onCategory("All gear");
      onProduct(variants[0]);
    } catch (e) {
      setError(problem(e));
    }
  }
  return (
    <div
      ref={group}
      className="search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setFocused(false);
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setFocused(false);
          group.current?.querySelector("input")?.focus();
        }
        if (
          e.key === "ArrowDown" &&
          e.target instanceof HTMLInputElement &&
          options.length
        ) {
          e.preventDefault();
          group.current?.querySelector("button")?.focus();
        }
      }}
    >
      <Search size={16} />
      <input
        aria-label="Search gear"
        maxLength={160}
        placeholder="Search gear"
        value={query}
        onFocus={() => setFocused(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setFocused(true);
        }}
      />
      {focused && options.length > 0 && (
        <ul aria-label="Search suggestions" className="suggestions">
          {options.map((s) => (
            <li key={s.kind + s.value}>
              <button onClick={() => choose(s)}>
                {s.label}
                <small>{s.kind}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  );
}

type Viewed = Pick<Product, "product_code" | "name" | "sku">;
export function useRecent() {
  const [recent, setRecent] = useState<Viewed[]>([]);
  useEffect(() => {
    try {
      const stored: unknown = JSON.parse(
        sessionStorage.getItem("fw_recent") ?? "[]",
      );
      if (Array.isArray(stored))
        setRecent(
          stored
            .filter(
              (v) =>
                v &&
                typeof v.name === "string" &&
                typeof v.product_code === "string" &&
                typeof v.sku === "string",
            )
            .slice(0, 6),
        );
    } catch {
      /* Storage is optional for this session. */
    }
  }, []);
  function remember(p: Product) {
    setRecent((previous) => {
      const next = [
        { name: p.name, sku: p.sku, product_code: p.product_code },
        ...previous.filter((v) => v.product_code !== p.product_code),
      ].slice(0, 6);
      try {
        sessionStorage.setItem("fw_recent", JSON.stringify(next));
      } catch {
        /* Keep the in-memory list. */
      }
      return next;
    });
  }
  return { recent, remember };
}
