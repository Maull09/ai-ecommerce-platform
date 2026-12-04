"use client";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Backpack,
  PackageOpen,
  MountainSnow,
  ShoppingBag,
  Compass,
  UserRound,
  Plus,
  X,
  SlidersHorizontal,
  Columns2,
} from "lucide-react";
import { api, problem, gearLink, type Cart, type Product } from "./client";
import { GearBundles } from "./SavedGear";
import { ProductDetail } from "./ProductDetail";
import { ProductCard } from "./ProductCard";
import { FeaturedGear } from "./FeaturedGear";
import { Bag } from "./Bag";
import { Chat } from "./Chat";
import { CustomerPanel } from "./CustomerPanel";
import { ComparePicker } from "./ComparePicker";
import { Comparison } from "./ProductTools";
import { GearSearch, useRecent } from "./GearSearch";
type ProductRoute = { variants: Product[]; sku: string };
type Destination = "bag" | "compare" | "account";
export default function Store({
  initialProduct,
  destination,
}: { initialProduct?: ProductRoute; destination?: Destination } = {}) {
  const [identity, setIdentity] = useState(0);
  return (
    <Storefront
      key={identity}
      destination={destination}
      initialProduct={initialProduct}
      onIdentityChange={() => setIdentity((n) => n + 1)}
    />
  );
}
function Storefront({
  initialProduct,
  destination,
  onIdentityChange,
}: {
  initialProduct?: ProductRoute;
  destination?: Destination;
  onIdentityChange: () => void;
}) {
  const [products, setProducts] = useState<Product[]>([]),
    [bag, setBag] = useState<Cart>({ items: [], version: 0 }),
    [ready, setReady] = useState(false);
  const categoryRoute = useParams<{ name?: string }>();
  const [semantic, setSemantic] = useState(false),
    [correct, setCorrect] = useState<string | null>(null),
    [nearby, setNearby] = useState<Product[]>([]),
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
  const [offer, setOffer] = useState("all");
  const [sort, setSort] = useState("name"),
    [capacity, setCapacity] = useState(""),
    [laptop, setLaptop] = useState("");
  const [waterproof, setWaterproof] = useState(false),
    [inStock, setInStock] = useState(false);
  const [comparison, setComparison] = useState<Product[]>([]);
  const [compareMode, setCompareMode] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(sessionStorage.getItem("fw_compare") ?? "[]");
      if (Array.isArray(saved))
        setComparison(
          saved
            .filter(
              (p) =>
                p?.category &&
                typeof p.sku === "string" &&
                typeof p.specs === "string" &&
                p.category === saved[0]?.category,
            )
            .slice(0, 3),
        );
    } catch {}
    setStorageReady(true);
  }, []);
  useEffect(() => {
    if (storageReady)
      try {
        sessionStorage.setItem("fw_compare", JSON.stringify(comparison));
      } catch {}
  }, [comparison, storageReady]);
  const [revision, setRevision] = useState(0);
  const [variants, setVariants] = useState(initialProduct?.variants ?? []);
  const [sku, setSku] = useState(initialProduct?.sku);
  const selected = variants.find((v) => v.sku === sku);
  useEffect(() => {
    const refreshPrice = () => setRevision((v) => v + 1);
    const interval = setInterval(refreshPrice, 60000);
    window.addEventListener("focus", refreshPrice);
    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", refreshPrice);
    };
  }, []);
  useEffect(() => {
    const ends = [...products, ...variants]
      .map((p) => Date.parse(p.sale_end ?? "") - Date.now())
      .filter((v) => v > 0 && v < 60000);
    if (!ends.length) return;
    const timer = setTimeout(
      () => setRevision((v) => v + 1),
      Math.min(...ends) + 50,
    );
    return () => clearTimeout(timer);
  }, [products, variants]);
  useEffect(() => {
    if (!initialProduct) return;
    let live = true;
    api<Product[]>(
      "/shop/product/" +
        encodeURIComponent(initialProduct.variants[0].product_code),
    )
      .then((rows) => {
        if (live) setVariants(rows);
      })
      .catch((e) => {
        if (live) setError(problem(e));
      });
    return () => {
      live = false;
    };
  }, [initialProduct, revision, bag.version]);
  const { recent, remember } = useRecent();
  const params = new URLSearchParams({
    query,
    category: category === "All gear" ? "" : category,
    sort,
  });
  if (offer !== "all") params.set("offer", offer);
  if (budget) params.set("maxCents", budget);
  if (capacity && Number(capacity) > 0) params.set("capacity", capacity);
  if (laptop) params.set("laptop", laptop);
  if (waterproof) params.set("waterproof", "yes");
  if (inStock) params.set("available", "yes");
  const filterQuery = params.toString();
  const [active, setActive] = useState<"chat" | null>(null),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!ready || (destination !== "bag" && active !== "chat")) return;
    let live = true;
    api<Cart>("/shop/cart")
      .then((v) => {
        if (live) setBag(v);
      })
      .catch((e) => {
        if (live) setError(problem(e));
      });
    return () => {
      live = false;
    };
  }, [active, revision, ready, destination]);
  const dialog = useRef<HTMLDialogElement>(null);
  const [categories, setCategories] = useState<string[]>([]);
  const [more, setMore] = useState(false);
  const queryVersion = useRef(0);
  const refresh = async () => setBag(await api<Cart>("/shop/cart"));
  useEffect(() => {
    function readLocation() {
      const match = location.pathname.match(/^\/category\/([^/]+)\/?$/);
      setCategory(match ? decodeURIComponent(match[1]) : "All gear");
      if (initialProduct)
        setSku(
          new URLSearchParams(location.search).get("variant") ??
            initialProduct.sku,
        );
    }
    readLocation();
    window.addEventListener("popstate", readLocation);
    if (!initialProduct && !destination)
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
    if (initialProduct || destination) return;
    let valid = true;
    queryVersion.current++;
    setMore(false);
    setCorrect(null);
    setNearby([]);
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
                  .then(async ({ suggestion }) => {
                    if (!valid || !suggestion) return;
                    setCorrect(suggestion);
                    const corrected = new URLSearchParams(filterQuery);
                    corrected.set("query", suggestion);
                    const rows = await api<Product[]>(
                      "/shop/products?" + corrected,
                    );
                    if (valid)
                      setNearby(
                        rows
                          .filter(
                            (p, index) =>
                              rows.findIndex(
                                (other) =>
                                  other.product_code === p.product_code,
                              ) === index,
                          )
                          .slice(0, 4),
                      );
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
  }, [
    filterQuery,
    bag.version,
    semantic,
    revision,
    initialProduct,
    destination,
  ]);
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
  async function add(p: Product, goToBag = false) {
    setBusy(true);
    try {
      await change(
        p,
        (bag.items.find((i) => i.sku === p.sku)?.quantity ?? 0) + 1,
      );
      if (goToBag) location.assign("/bag");
      else setNotice(p.name + " added to bag");
    } catch (e) {
      setError(problem(e));
    } finally {
      setBusy(false);
    }
  }
  const select = (p: Product) => location.assign(gearLink(p));
  useEffect(() => {
    if (selected) remember(selected);
  }, [selected?.sku]);
  function chooseVariant(p: Product) {
    setSku(p.sku);
    history.replaceState(null, "", gearLink(p));
  }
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
        : items[0] && items[0].category !== p.category
          ? items
          : [...items, p].slice(0, 3),
    );
  }
  function compareButton(p: Product) {
    return (
      <button
        disabled={!storageReady}
        onClick={() => {
          const included = comparison.some((item) => item.sku === p.sku);
          if (
            included ||
            (comparison.length < 3 &&
              (!comparison.length || comparison[0].category === p.category))
          ) {
            try {
              sessionStorage.setItem(
                "fw_compare",
                JSON.stringify(included ? comparison : [...comparison, p]),
              );
              location.assign("/compare");
              return;
            } catch {
              // Carry the variant in the URL when session storage is unavailable.
            }
          }
          const params = new URLSearchParams({
            product: p.product_code,
            variant: p.sku,
          });
          location.assign("/compare?" + params);
        }}
      >
        Compare variant
      </button>
    );
  }
  const [candidate, setCandidate] = useState<Product | null>(null);
  useEffect(() => {
    if (destination !== "compare") return;
    const params = new URLSearchParams(location.search);
    const code = params.get("product"),
      variant = params.get("variant");
    if (!code || !variant) return;
    let current = true;
    api<Product[]>("/shop/product/" + encodeURIComponent(code))
      .then((rows) => {
        if (!current) return;
        const item = rows.find((p) => p.sku === variant);
        if (item) setCandidate(item);
        else setError("This variant is no longer available.");
      })
      .catch((e) => {
        if (current) setError(problem(e));
      });
    return () => {
      current = false;
    };
  }, [destination]);
  const alreadySelected = comparison.some((p) => p.sku === candidate?.sku);
  const categoryConflict =
    !!candidate &&
    !!comparison.length &&
    candidate.category !== comparison[0].category;
  function finishCandidate() {
    setCandidate(null);
    history.replaceState(null, "", "/compare");
  }
  useEffect(() => {
    if (!candidate || !storageReady) return;
    if (alreadySelected) finishCandidate();
    else if (!categoryConflict && comparison.length < 3)
      setComparison((items) =>
        items.some((p) => p.sku === candidate.sku)
          ? items
          : [...items, candidate],
      );
  }, [
    candidate,
    storageReady,
    alreadySelected,
    categoryConflict,
    comparison.length,
  ]);
  const selectionKey = JSON.stringify(
    comparison.map((p) => [p.product_code, p.sku]),
  );
  useEffect(() => {
    if (destination !== "compare" || !storageReady) return;
    const pairs: [string, string][] = JSON.parse(selectionKey);
    if (!pairs.length) return;
    let live = true;
    const codes = [...new Set(pairs.map(([code]) => code))];
    Promise.all(
      codes.map((code) =>
        api<Product[]>("/shop/product/" + encodeURIComponent(code)),
      ),
    )
      .then((results) => {
        if (!live) return;
        const latest = results.flat();
        const rows = pairs.flatMap(([, sku]) =>
          latest.filter((p) => p.sku === sku),
        );
        setComparison((current) =>
          current.length === pairs.length &&
          current.every((item, i) => item.sku === pairs[i][1])
            ? rows.filter((p) => p.category === rows[0]?.category)
            : current,
        );
      })
      .catch((e) => {
        if (live) setError(problem(e));
      });
    return () => {
      live = false;
    };
  }, [destination, storageReady, selectionKey, revision]);
  const seen = new Set<string>();
  const groups = products.filter((p) => {
    if (seen.has(p.product_code)) return false;
    seen.add(p.product_code);
    return true;
  });
  const activeFilters = [
    offer !== "all",
    semantic,
    budget,
    capacity,
    laptop,
    waterproof,
    inStock,
  ].filter(Boolean).length;
  function shoppingChat(inline: boolean) {
    return (
      <Chat
        inline={inline}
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
      />
    );
  }
  const count = bag.items.reduce((s, i) => s + i.quantity, 0);
  return (
    <>
      <header className="shop-header">
        <a className="brand" href="/">
          <MountainSnow />
          Fieldwork<span>Supply Co.</span>
        </a>
        <nav>
          <a href="/#catalog">
            <Backpack size={17} aria-hidden="true" /> Shop gear
          </a>
          <a href="/#bundles">
            <PackageOpen size={17} aria-hidden="true" /> Gear bundles
          </a>
          <a href="/compare">
            <Columns2 size={17} aria-hidden="true" /> Compare
          </a>
          <button
            aria-label="Ask the field guide"
            title="Ask the field guide"
            onClick={() => {
              if (!initialProduct && !destination && category === "All gear") {
                const field = document.getElementById("home-guide-input");
                field?.scrollIntoView({ block: "center" });
                field?.focus({ preventScroll: true });
              } else setActive("chat");
            }}
            disabled={!ready}
          >
            <Compass size={19} /> <span>Field guide</span>
          </button>
        </nav>
        <a href="/bag" className="bagbtn" aria-label={"Bag " + count}>
          <ShoppingBag size={17} /> <span className="bag-label">Bag</span>{" "}
          <span>{count}</span>
        </a>
        <a
          href="/account"
          aria-label={
            bag.profileName ? "Account, " + bag.profileName : "Account"
          }
          title={bag.profileName || "Account"}
          className="account-link"
        >
          <UserRound size={19} />
          <span>{bag.profileName || "Account"}</span>
        </a>
      </header>
      {destination ? (
        <main className="shop-destination">
          <a className="back-link" href="/#catalog">
            <ArrowLeft size={16} aria-hidden="true" /> Continue shopping
          </a>
          <h1>
            {destination === "account"
              ? "Customer account"
              : destination === "bag"
                ? "Shopping bag"
                : "Compare gear"}
          </h1>
          {destination === "account" ? (
            ready ? (
              <CustomerPanel
                onIdentityChange={onIdentityChange}
                bag={bag}
                refresh={refresh}
                openBag={() => location.assign("/bag")}
              />
            ) : (
              <p>Loading account…</p>
            )
          ) : destination === "bag" ? (
            ready ? (
              <Bag bag={bag} change={change} onUpdate={refresh} standalone />
            ) : (
              <p>Loading bag…</p>
            )
          ) : !storageReady ? (
            <p>Loading selection…</p>
          ) : (
            <>
              {candidate &&
                !alreadySelected &&
                (categoryConflict || comparison.length >= 3) && (
                  <section className="detail-block compare-request">
                    <h2>Compare {candidate.name}</h2>
                    {categoryConflict ? (
                      <>
                        <p>
                          Your current selection is in {comparison[0].category}.
                        </p>
                        <button onClick={() => setComparison([candidate])}>
                          Start a {candidate.category} comparison
                        </button>
                      </>
                    ) : (
                      <p>
                        Remove one of the three selected variants to add this
                        one.
                      </p>
                    )}
                    <button onClick={finishCandidate}>
                      Keep current selection
                    </button>
                  </section>
                )}
              <ComparePicker
                items={comparison}
                add={toggleCompare}
                clear={() => setComparison([])}
              />
              {comparison.length > 0 && (
                <Comparison items={comparison} remove={toggleCompare} />
              )}
            </>
          )}
        </main>
      ) : initialProduct ? (
        selected ? (
          <ProductDetail
            product={selected}
            variants={variants}
            choose={chooseVariant}
            ready={ready && !busy}
            add={() => add(selected)}
            buy={() => add(selected, true)}
            compare={compareButton(selected)}
          />
        ) : (
          <main>
            <h1>Variant unavailable</h1>
            <a href="/">Return to the catalog</a>
          </main>
        )
      ) : (
        <main>
          {category === "All gear" ? (
            <>
              <section className="hero">
                <img
                  src="/gear/ridge.jpg"
                  alt="A hiker crossing a sunlit alpine ridge"
                />
                <div className="hero-content">
                  <h1>
                    Take the
                    <br />
                    <em>long way.</em>
                  </h1>
                  <a href="#catalog" className="hero-cta">
                    Explore the gear <ArrowRight size={17} />
                  </a>
                </div>
              </section>
              <div className="home-collections">
                <FeaturedGear revision={revision} />
                <GearBundles
                  version={bag.version}
                  refresh={refresh}
                  revision={revision}
                />
                <section
                  id="shopping-guide"
                  className="ai-shopping"
                  aria-labelledby="ai-heading"
                >
                  <h2 id="ai-heading">Shop with the AI field guide</h2>
                  {ready ? shoppingChat(true) : <p>Loading shopping chat…</p>}
                </section>
              </div>
            </>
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
              {category === "All gear" && <h2>Individual gear</h2>}
              <button
                className="compare-mode"
                aria-pressed={compareMode}
                onClick={() => setCompareMode(!compareMode)}
              >
                <Columns2 size={16} /> Compare gear
              </button>
            </div>
            <div className="toolbar">
              <select
                aria-label="Category"
                value={category}
                onChange={(e) => navigateCategory(e.target.value)}
              >
                {["All gear", ...categories].map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
              <GearSearch
                query={query}
                setQuery={setQuery}
                onCategory={navigateCategory}
                onProduct={select}
              />
              <label className="order-by">
                Order by
                <select value={sort} onChange={(e) => setSort(e.target.value)}>
                  <option value="name">
                    {semantic ? "Best match" : "Product name"}
                  </option>
                  <option value="price-asc">Price: low to high</option>
                  <option value="price-desc">Price: high to low</option>
                </select>
              </label>
              <button
                className="filterbtn"
                aria-expanded={filters}
                aria-controls="catalog-options"
                onClick={() => setFilters(!filters)}
              >
                <SlidersHorizontal size={17} /> Filters
                {activeFilters > 0 && <span> ({activeFilters})</span>}
              </button>
            </div>
            <div
              className="catalog-controls filter-panel"
              id="catalog-options"
              hidden={!filters}
            >
              <label>
                Offers
                <select
                  value={offer}
                  onChange={(e) => setOffer(e.target.value)}
                >
                  <option value="all">All prices</option>
                  <option value="sale">On sale</option>
                  <option value="flash">Flash sales</option>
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
            {error && (
              <p role="alert">
                {error}{" "}
                <button onClick={() => location.reload()}>Reload shop</button>
              </p>
            )}
            <div className="grid">
              {groups.map((p) => (
                <ProductCard
                  key={p.sku}
                  product={p}
                  comparison={compareMode && compareButton(p)}
                >
                  <button
                    className="quick-add"
                    aria-label={"Add " + p.name + " to bag"}
                    title={"Add " + p.name + " to bag"}
                    disabled={!ready || busy || !p.available}
                    onClick={() => add(p)}
                  >
                    <Plus size={18} />
                  </button>
                </ProductCard>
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
            {!!nearby.length && correct && !groups.length && (
              <section
                className="nearby-products"
                aria-label="Closest products"
              >
                <h3>Closest products</h3>
                <div className="grid">
                  {nearby.map((p) => (
                    <ProductCard key={p.product_code} product={p} />
                  ))}
                </div>
              </section>
            )}
            {more && (
              <button disabled={busy} onClick={loadMore}>
                Load more gear
              </button>
            )}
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
                            "/shop/product/" +
                              encodeURIComponent(v.product_code),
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
      )}
      {(initialProduct || destination) && error && !active && (
        <p role="alert">{error}</p>
      )}
      <footer>
        <span>Fieldwork Supply Co.</span>
      </footer>
      <div aria-live="polite" className={notice ? "toast" : ""}>
        {notice}
      </div>
      <dialog
        ref={dialog}
        aria-labelledby="panel-title"
        onCancel={() => setActive(null)}
        onClose={() => setActive(null)}
      >
        <div className="drawerhead">
          <h2 id="panel-title">Field guide</h2>
          <button aria-label="Close panel" onClick={() => setActive(null)}>
            <X />
          </button>
        </div>
        {active === "chat" && shoppingChat(false)}
        {active && notice && <p role="status">{notice}</p>}
        {active && error && <p role="alert">{error}</p>}
      </dialog>
    </>
  );
}
