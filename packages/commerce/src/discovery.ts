import { pool } from "../../db/index.ts";
import { filters, ShopError } from "./catalog.ts";
import type { z } from "zod";
const model = () => process.env.EMBEDDING_MODEL ?? "all-minilm";
async function embed(texts: string[]): Promise<number[][]> {
  try {
    const response = await fetch(
      (process.env.OLLAMA_URL ?? "http://127.0.0.1:11435") + "/api/embed",
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: model(), input: texts }),
        signal: AbortSignal.timeout(60000),
      },
    );
    if (!response.ok) throw Error();
    const { embeddings } = await response.json();
    if (
      !Array.isArray(embeddings) ||
      embeddings.length !== texts.length ||
      embeddings.some(
        (v) => !Array.isArray(v) || !v.length || !v.every(Number.isFinite),
      )
    )
      throw Error();
    return embeddings.map((v) =>
      v.map((n: number) => (Math.abs(n) < 1e-20 ? 0 : n)),
    );
  } catch {
    throw new ShopError(
      503,
      "Semantic search needs the local Ollama embedding model " + model() + ".",
    );
  }
}
const documentSQL = "concat_ws(' ',v.name,v.category,v.color,v.specs)";
async function indexCatalog() {
  for (;;) {
    const { rows } = await pool.query(
      `SELECT v.sku,${documentSQL} AS document FROM variants v LEFT JOIN catalog_vectors e USING(sku)
 WHERE v.published AND (e.sku IS NULL OR e.model<>$1 OR e.document<>${documentSQL}) ORDER BY v.sku LIMIT 32`,
      [model()],
    );
    if (!rows.length) return;
    const vectors = await embed(rows.map((v) => v.document));
    await pool.query(
      `INSERT INTO catalog_vectors(sku,document,embedding,model) SELECT sku,document,embedding,$1 FROM jsonb_to_recordset($2) r(sku text,document text,embedding real[])
 ON CONFLICT(sku) DO UPDATE SET model=excluded.model,document=excluded.document,embedding=excluded.embedding`,
      [
        model(),
        JSON.stringify(rows.map((r, i) => ({ ...r, embedding: vectors[i] }))),
      ],
    );
  }
}
let indexing: Promise<void> | undefined;
export async function semanticSearch(input: z.input<typeof filters>) {
  const f = filters.parse(input);
  if (!f.query.trim()) return [];
  indexing ??= indexCatalog().finally(() => {
    indexing = undefined;
  });
  const [, vectors] = await Promise.all([indexing, embed([f.query])]);
  const ranked = (
    await pool.query(
      `SELECT v.*,v.release_date::text AS release_date,(SELECT sum(a::double precision*b::double precision) FROM unnest(e.embedding,$1::real[]) AS component(a,b)) AS relevance
 FROM catalog_variants v JOIN catalog_vectors e USING(sku) WHERE v.published AND v.available>0 AND e.model=$2 AND e.document=${documentSQL}
 AND ($3='' OR v.category=$3) AND ($4::int IS NULL OR v.cents<=$4) AND ($5::numeric IS NULL OR capacity_l=$5) AND ($6::numeric IS NULL OR laptop_inches>=$6)
 AND ($7::boolean IS NULL OR waterproof=$7) AND ($8='all' OR ($8='sale' AND sale_kind IS NOT NULL) OR sale_kind=$8) ORDER BY relevance DESC,v.sku LIMIT 24`,
      [
        vectors[0],
        model(),
        f.category,
        f.maxCents ?? null,
        f.capacity ?? null,
        f.laptop ?? null,
        f.waterproof ? true : null,
        f.offer,
      ],
    )
  ).rows;
  const matches = ranked.filter(
    (v) => v.relevance >= Math.max(0.15, (ranked[0]?.relevance ?? 0) - 0.18),
  );
  if (f.sort !== "name")
    matches.sort((a, b) =>
      f.sort === "price-asc" ? a.cents - b.cents : b.cents - a.cents,
    );
  return matches;
}
function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(
        next[j - 1] + 1,
        row[j] + 1,
        row[j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
    row = next;
  }
  return row[b.length];
}
export async function correction(query: string) {
  const words = query.toLowerCase().trim().split(/\s+/);
  const vocabulary = (
    await pool.query(
      "SELECT DISTINCT word FROM variants, LATERAL regexp_split_to_table(lower(name||' '||category||' '||specs),'[^a-z0-9]+') word WHERE published AND length(word) BETWEEN 3 AND 35 ORDER BY word",
    )
  ).rows.map((r) => r.word as string);
  const proposed = words
    .map((w) => {
      if (w.length < 3 || vocabulary.includes(w)) return w;
      let nearest = w,
        best = w.length >= 5 ? 3 : 2;
      for (const candidate of vocabulary) {
        if (Math.abs(candidate.length - w.length) >= best) continue;
        const d = distance(w, candidate);
        if (d < best) {
          best = d;
          nearest = candidate;
        }
      }
      return nearest;
    })
    .join(" ");
  return proposed !== words.join(" ") ? proposed : null;
}
