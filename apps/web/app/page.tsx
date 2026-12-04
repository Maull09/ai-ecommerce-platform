"use client";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  MountainSnow,
  ShoppingBag,
  Compass,
  ArrowUpRight,
  ArrowRight,
  Plus,
  X,
  SlidersHorizontal,
} from "lucide-react";
import {
  api,
  problem,
  money,
  type Cart,
  type Product,
} from "../components/client";
import { SaveVariant, GearBundles } from "../components/SavedGear";
import { CatalogPhoto } from "../components/CatalogPhoto";
import { ConversationTools } from "../components/ConversationTools";
import { preorder } from "../components/client";
import { Bag } from "../components/Bag";
import { Chat } from "../components/Chat";
import { CustomerPanel } from "../components/CustomerPanel";
import {
  Comparison,
  FitGuide,
  ProductReviews,
} from "../components/ProductTools";
import { GearSearch, useRecent } from "../components/GearSearch";
export default function Store() {
  const [identity, setIdentity] = useState(0);
  return (
    <Storefront
      key={identity}
      accountOpen={identity > 0}
      onIdentityChange={() => setIdentity((n) => n + 1)}
    />
  );
}
function Storefront({
  accountOpen,
  onIdentityChange,
}: {
  accountOpen: boolean;
  onIdentityChange: () => void;
}) {
  const [products, setProducts] = useState<Product[]>([]),
    [bag, setBag] = useState<Cart>({ items: [], version: 0 }),
    [ready, setReady] = useState(false);
  const categoryRoute = useParams<{ name?: string }>();
  const [semantic, setSemantic] = useState(false),
    [correct, setCorrect] = useState<string | null>(null),
    [searching, setSearching] = useState(false);
  function navigateCategory(name: string) {
    setCategory(name);
    history.pushState(
      null,
      "",
      name === "All gear"
        ? "/#catalog"
        : "/category/" + encodeURIComponent(name) + "#catalog",
    );
  }
  const [query, setQuery] = useState(""),
    [category, setCategory] = useState(categoryRoute?.name ?? "All gear"),
    [budget, setBudget] = useState(""),
    [filters, setFilters] = useState(false);
  const [sort, setSort] = useState("name"),
    [capacity, setCapacity] = useState(""),
    [laptop, setLaptop] = useState("");
  const [waterproof, setWaterproof] = useState(false),
    [inStock, setInStock] = useState(false);
  const [comparison, setComparison] = useState<Product[]>([]);
  const { recent, remember } = useRecent();
  const params = new URLSearchParams({
    query,
    category: category === "All gear" ? "" : category,
    sort,
  });
  if (budget) params.set("maxCents", budget);
  if (capacity && Number(capacity) > 0) params.set("capacity", capacity);
  if (laptop) params.set("laptop", laptop);
  if (waterproof) params.set("waterproof", "yes");
  if (inStock) params.set("available", "yes");
  const filterQuery = params.toString();
  const [active, setActive] = useState<
      "chat" | "bag" | "product" | "account" | "compare" | null
    >(accountOpen ? "account" : null),
    [selected, setSelected] = useState<Product | null>(null),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [variants, setVariants] = useState<Product[]>([]);
  const [more, setMore] = useState(false);
  const queryVersion = useRef(0);
  const selectionVersion = useRef(0);
  const refresh = async () => setBag(await api<Cart>("/shop/cart"));
  useEffect(() => {
    function readLocation() {
      const match = location.pathname.match(/^\/category\/([^/]+)\/?$/);
      setCategory(match ? decodeURIComponent(match[1]) : "All gear");
      const link = new URLSearchParams(location.search),
        code = link.get("product"),
        sku = link.get("variant");
      if (code && sku)
        api<Product[]>("/shop/product/" + encodeURIComponent(code))
          .then((rows) => {
            const p = rows.find((v) => v.sku === sku);
            if (p) select(p);
            else setError("That linked variant is no longer available.");
          })
          .catch((e) => setError(problem(e)));
    }
    readLocation();
    window.addEventListener("popstate", readLocation);
    api<string[]>("/shop/categories")
      .then(setCategories)
      .catch((e) => setError(problem(e)));
    api("/shop/session", {})
      .then(refresh)
      .then(() => setReady(true))
      .catch((e) => setError(problem(e)));
    return () => window.removeEventListener("popstate", readLocation);
  }, []);
  useEffect(() => {
    let valid = true;
    queryVersion.current++;
    setMore(false);
    setCorrect(null);
    setSearching(true);
    setError("");
    const useSemantic = semantic && !!query.trim();
    const timer = setTimeout(
      () => {
        api<Product[]>(
          (useSemantic ? "/shop/semantic?" : "/shop/products?") + filterQuery,
        )
          .then((p) => {
            if (valid) {
              setProducts(p);
              setMore(!useSemantic && p.length === 60);
              if (!p.length && query.trim() && !useSemantic)
                void api<{ suggestion: string | null }>(
                  "/shop/correction?query=" + encodeURIComponent(query),
                )
                  .then((v) => {
                    if (valid) setCorrect(v.suggestion);
                  })
                  .catch(() => {});
            }
          })
          .catch((e) => {
            if (valid) {
              setError(problem(e));
              setProducts([]);
            }
          })
          .finally(() => {
            if (valid) setSearching(false);
          });
      },
      useSemantic ? 350 : 0,
    );
    return () => {
      clearTimeout(timer);
      valid = false;
    };
  }, [filterQuery, bag.version, semantic]);
  useEffect(() => {
    if (active && !dialog.current?.open) dialog.current?.showModal();
    if (!active && dialog.current?.open) dialog.current.close();
  }, [active]);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 2800);
    return () => clearTimeout(timer);
  }, [notice]);
  async function change(p: Product, n: number) {
    try {
      await api("/shop/cart", {
        sku: p.sku,
        quantity: n,
        version: bag.version,
        requestId: crypto.randomUUID(),
      });
    } finally {
      await refresh();
    }
  }
  async function add(p: Product) {
    setBusy(true);
    try {
      await change(
        p,
        (bag.items.find((i) => i.sku === p.sku)?.quantity ?? 0) + 1,
      );
      setNotice(p.name + " added to bag");
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  const select = (p: Product) => {
    const version = ++selectionVersion.current;
    setVariants([p]);
    setSelected(p);
    setActive("product");
    api<Product[]>("/shop/product/" + encodeURIComponent(p.product_code))
      .then((rows) => {
        if (version !== selectionVersion.current) return;
        setVariants(rows);
        const current =
          rows.find((row) => row.sku === p.sku) ?? rows[0] ?? null;
        setSelected(current);
        if (current) remember(current);
        if (!rows.length) setError("This product is no longer available.");
      })
      .catch((e) => setError(problem(e)));
  };
  async function loadMore() {
    const version = queryVersion.current;
    const params = new URLSearchParams(filterQuery);
    params.set("after", products[products.length - 1].sku);
    setBusy(true);
    try {
      const rows = await api<Product[]>("/shop/products?" + params);
      if (queryVersion.current === version) {
        setProducts((p) => [...p, ...rows]);
        setMore(rows.length === 60);
      }
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  function toggleCompare(p: Product) {
    setComparison((items) =>
      items.some((v) => v.sku === p.sku)
        ? items.filter((v) => v.sku !== p.sku)
        : [...items, p].slice(0, 3),
    );
  }
  function compareButton(p: Product) {
    const included = comparison.some((v) => v.sku === p.sku);
    return (
      <button
        aria-pressed={included}
        disabled={!included && comparison.length >= 3}
        onClick={() => toggleCompare(p)}
      >
        {included ? "Remove from comparison" : "Compare variant"}
      </button>
    );
  }
  const showComparison = (
    <button
      disabled={comparison.length < 2}
      onClick={() => setActive("compare")}
    >
      Compare selected ({comparison.length}/3)
    </button>
  );
  const seen = new Set<string>();
  const groups = products.filter((p) => {
    if (seen.has(p.product_code)) return false;
    seen.add(p.product_code);
    return true;
  });
  const count = bag.items.reduce((s, i) => s + i.quantity, 0);
  return (
    <>
      <header>
        <a className="brand" href="/">
          <MountainSnow />
          Fieldwork<span>Supply Co.</span>
        </a>
        <nav>
          <a href="#catalog">Shop gear</a>
          <button onClick={() => setActive("chat")} disabled={!ready}>
            <Compass size={17} /> Field guide
          </button>
        </nav>
        <button
          className="account-link"
          disabled={!ready}
          onClick={() => setActive("account")}
        >
          Account
        </button>
        <button
          className="bagbtn"
          onClick={() => setActive("bag")}
          disabled={!ready}
        >
          <ShoppingBag size={17} /> Bag <span>{count}</span>
        </button>
      </header>
      <main>
        {category === "All gear" ? (
          <section className="hero">
            <img
              src="/gear/ridge.jpg"
              alt="A hiker crossing a sunlit alpine ridge"
            />
            <div className="hero-content">
              <div className="eyebrow">
                <i /> Trail collection
              </div>
              <h1>
                Take the
                <br />
                <em>long way.</em>
              </h1>
              <p>Trail packs, hydration, and everyday carry.</p>
              <a href="#catalog" className="hero-cta">
                Explore the gear <ArrowRight size={17} />
              </a>
            </div>
          </section>
        ) : (
          <section className="category-heading">
            <nav aria-label="Breadcrumb">
              <a href="/#catalog">Shop gear</a> / {category}
            </nav>
            <h1>{category}</h1>
          </section>
        )}
        <section id="catalog" className="catalog">
          <div className="cataloghead">
            <div>
              <h2>
                Shop the gear<span>.</span>
              </h2>
            </div>
            <button
              className="guidebtn"
              onClick={() => setActive("chat")}
              disabled={!ready}
            >
              <Compass size={21} /> Ask the field guide{" "}
              <ArrowUpRight size={16} />
            </button>
          </div>
          <div className="toolbar">
            <div className="tabs">
              {["All gear", ...categories].map((c) => (
                <button
                  className={category === c ? "chosen" : ""}
                  aria-pressed={category === c}
                  key={c}
                  onClick={() => navigateCategory(c)}
                >
                  {c}
                </button>
              ))}
            </div>
            <GearSearch
              query={query}
              setQuery={setQuery}
              onCategory={navigateCategory}
              onProduct={select}
            />
            <button
              className="filterbtn"
              aria-expanded={filters}
              onClick={() => setFilters(!filters)}
            >
              <SlidersHorizontal size={17} /> Filters
            </button>
          </div>
          <div className="catalog-controls">
            <label>
              Sort by
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="name">
                  {semantic ? "Best match" : "Product name"}
                </option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
              </select>
            </label>
            <label>
              <input
                type="checkbox"
                checked={semantic}
                onChange={(e) => setSemantic(e.target.checked)}
              />{" "}
              Search by intended use
            </label>
            {comparison.length > 0 && (
              <>
                {showComparison}
                <button onClick={() => setComparison([])}>
                  Clear selection
                </button>
              </>
            )}
          </div>
          {filters && (
            <div className="catalog-controls">
              <label className="filter">
                Maximum price{" "}
                <select
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                >
                  <option value="">Any price</option>
                  <option value="5000">$50</option>
                  <option value="10000">$100</option>
                </select>
              </label>
              <label>
                Capacity (liters)
                <input
                  type="number"
                  min="0.001"
                  step="any"
                  value={capacity}
                  placeholder="Any"
                  onChange={(e) => setCapacity(e.target.value)}
                />
              </label>
              <label>
                Laptop fit
                <select
                  value={laptop}
                  onChange={(e) => setLaptop(e.target.value)}
                >
                  <option value="">Any size</option>
                  {[13, 14, 15, 16, 17].map((n) => (
                    <option value={n} key={n}>
                      {n} inches
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={waterproof}
                  onChange={(e) => setWaterproof(e.target.checked)}
                />{" "}
                Waterproof shell
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                />{" "}
                In stock only
              </label>
            </div>
          )}
          {error && (
            <p role="alert">
              {error}{" "}
              <button onClick={() => location.reload()}>Reload shop</button>
            </p>
          )}
          <div className="grid">
            {groups.map((p) => (
              <article key={p.sku}>
                <button className="photo" onClick={() => select(p)}>
                  <img src={p.image} alt={p.name + " in " + p.color} />
                </button>
                <div className="productmeta">
                  {p.category} <span> / </span> {p.specs.split(" · ")[0]}
                </div>
                <div className="producttitle">
                  <button onClick={() => select(p)}>{p.name}</button>
                  <b>{money(p.cents)}</b>
                </div>
                <div className="cardfoot">
                  <small>
                    {p.color}
                    {preorder(p) ? " · Preorder" : ""}
                  </small>
                  <button
                    aria-label={"Add " + p.name + " to bag"}
                    disabled={!ready || busy || p.available === 0}
                    onClick={() => add(p)}
                  >
                    <Plus size={16} />
                  </button>
                </div>
                {compareButton(p)}
              </article>
            ))}
          </div>
          {!groups.length && (
            <p>
              {ready && !searching
                ? "No gear matches these filters."
                : "Loading the catalog…"}
            </p>
          )}
          {correct && (
            <button onClick={() => setQuery(correct)}>
              Did you mean {correct}?
            </button>
          )}
          {more && (
            <button disabled={busy} onClick={loadMore}>
              Load more gear
            </button>
          )}
          <GearBundles version={bag.version} refresh={refresh} />
          {recent.length > 0 && (
            <section className="gear-section">
              <h3>Recently viewed</h3>
              <div className="recent-list">
                {recent.map((v) => (
                  <button
                    key={v.product_code}
                    onClick={async () => {
                      try {
                        const rows = await api<Product[]>(
                          "/shop/product/" + encodeURIComponent(v.product_code),
                        );
                        if (!rows.length)
                          throw new Error("Product no longer available.");
                        select(rows.find((p) => p.sku === v.sku) ?? rows[0]);
                      } catch (e) {
                        setError(problem(e));
                      }
                    }}
                  >
                    {v.name}
                  </button>
                ))}
              </div>
            </section>
          )}
        </section>
      </main>
      <footer>
        <span>Fieldwork Supply Co.</span>
        <a href="/staff">Staff workspace ↗</a>
      </footer>
      <div aria-live="polite" className={notice ? "toast" : ""}>
        {notice}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="panel-title"
        className={active === "compare" ? "comparison-panel" : undefined}
        onCancel={() => setActive(null)}
        onClose={() => setActive(null)}
      >
        <div className="drawerhead">
          <h2 id="panel-title">
            {active === "chat"
              ? "Field guide"
              : active === "bag"
                ? "Shopping bag"
                : active === "account"
                  ? "Customer account"
                  : active === "compare"
                    ? "Compare gear"
                    : "Gear details"}
          </h2>
          <button aria-label="Close panel" onClick={() => setActive(null)}>
            <X />
          </button>
        </div>
        {active === "account" && (
          <CustomerPanel
            onIdentityChange={onIdentityChange}
            bag={bag}
            refresh={refresh}
            openBag={() => setActive("bag")}
          />
        )}
        {active === "compare" && (
          <Comparison
            items={comparison}
            remove={(p) => {
              toggleCompare(p);
              if (comparison.length <= 2) setActive(null);
            }}
          />
        )}
        {active === "bag" && (
          <Bag bag={bag} change={change} onUpdate={refresh} />
        )}
        {active === "chat" && (
          <Chat
            refresh={refresh}
            checkoutPanel={(quote) => (
              <Bag
                key={quote?.id ?? "bag"}
                bag={bag}
                change={change}
                onUpdate={refresh}
                initialQuote={quote}
              />
            )}
            select={select}
          />
        )}
        {active === "product" && selected && (
          <div className="detail">
            <CatalogPhoto key={selected.sku} product={selected} />
            <small>{selected.category}</small>
            <h3>{selected.name}</h3>
            <p>{selected.specs}</p>
            <p>
              Downtown · {selected.available - selected.trailhead} available
              <br />
              Trailhead · {selected.trailhead} available
            </p>
            <SaveVariant key={selected.sku} product={selected} />
            {preorder(selected) && (
              <p>
                Preorder · Expected release{" "}
                {selected.release_date?.slice(0, 10)}
              </p>
            )}
            <label>
              Variant
              <select
                value={selected.sku}
                onChange={(e) =>
                  setSelected(
                    variants.find((p) => p.sku === e.target.value) ?? selected,
                  )
                }
              >
                {variants.map((p) => (
                  <option key={p.sku} value={p.sku}>
                    {p.color} · {p.specs.split(" · ")[0]}
                  </option>
                ))}
              </select>
            </label>
            <p>
              {money(selected.cents)} · {selected.available} available
            </p>
            <button
              className="primary"
              disabled={!ready || busy || !selected.available}
              onClick={() => add(selected)}
            >
              {preorder(selected) ? "Preorder this variant" : "Add to bag"}
            </button>
            <button onClick={() => setActive("bag")}>View bag</button>
            {compareButton(selected)}
            {comparison.length > 0 && showComparison}
            <FitGuide items={variants} />
            <ConversationTools
              key={"questions-" + selected.sku}
              sku={selected.sku}
            />
            <ProductReviews
              key={selected.product_code}
              code={selected.product_code}
            />
          </div>
        )}
        {active && notice && <p role="status">{notice}</p>}
        {active && error && <p role="alert">{error}</p>}
      </dialog>
    </>
  );
}
