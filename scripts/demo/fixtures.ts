export type DemoOrder = {
  daysAgo: number;
  status: "delivered" | "collected" | "shipped" | "ready" | "paid";
  items: Record<string, number>;
  review?: { sku: string; stars: number; body: string };
};

export type DemoShopper = {
  name: string;
  address: string;
  secondAddress?: string;
  verified?: boolean;
  cart?: Record<string, number>;
  handoff?: { question: string; reply?: string };
  orders: DemoOrder[];
};

export const shoppers: DemoShopper[] = [
  {
    name: "mira", address: "14 Juniper Loop, Demo Valley",
    secondAddress: "Unit 2, 80 Maproom Lane, Demo Valley",
    cart: { "kestrel-10l": 1, "larch-22": 2 },
    handoff: { question: "Can a friend collect my order at the trailhead?", reply: "Yes. Have them bring the order reference to the Trailhead counter." },
    orders: [
      { daysAgo: 28, status: "delivered", items: { "fern-long": 1, "drift-large": 1 },
        review: { sku: "fern-long", stars: 4, body: "Easy to fold with cold hands. It fits better strapped outside my pack." } },
      { daysAgo: 12, status: "collected", items: { "alder-1l": 1, "larch-19": 2 },
        review: { sku: "alder-1l", stars: 5, body: "The handles tuck away neatly and the one-liter pot was enough for my evening meal." } },
      { daysAgo: 1, status: "ready", items: { "grove-sm": 1 } },
    ],
  },
  {
    name: "bayu", address: "23 Alder Row, Demo Valley", cart: { "aspen-low": 1 },
    orders: [{ daysAgo: 3, status: "shipped", items: { "talus-130": 1, "northline-map": 1 } }],
  },
  {
    name: "lina", address: "9 Fern Trail, Demo Valley",
    orders: [{ daysAgo: 17, status: "delivered", items: { "bracken-regular": 1, "fern-short": 1 },
      review: { sku: "bracken-regular", stars: 5, body: "Warm on our cool spring overnight. The mummy cut leaves just enough room at the feet." } }],
  },
  {
    name: "dimas", address: "41 Slate Bend, Demo Valley",
    handoff: { question: "Which strap length would you suggest for setting up my hammock?" },
    orders: [{ daysAgo: 9, status: "collected", items: { "sierra-single": 1 },
      review: { sku: "sierra-single", stars: 4, body: "Packs down small. The single width suits sitting and reading at camp." } }],
  },
  {
    name: "nia", address: "5 Lantern Court, Demo Valley", verified: false,
    cart: { "flint-250": 1, "delta-hand": 1 }, orders: [],
  },
  {
    name: "rio", address: "18 Kettle Walk, Demo Valley",
    orders: [{ daysAgo: 14, status: "delivered", items: { "birch-12l": 1, "ember-cream-350": 2 },
      review: { sku: "birch-12l", stars: 4, body: "The short spout pours cleanly into two mugs. I let the handle cool before packing." } }],
  },
  {
    name: "ayu", address: "8 Basalt Lane, Demo Valley",
    orders: [{ daysAgo: 2, status: "ready", items: { "aspen-tall": 1, "rill-800": 2 } }],
  },
  {
    name: "sam", address: "31 Larch Turn, Demo Valley",
    orders: [{ daysAgo: 22, status: "delivered", items: { "kestrel-20l": 1, "delta-bath": 1 },
      review: { sku: "kestrel-20l", stars: 5, body: "Rolled up my spare layers in one bag. The bright yellow was easy to spot in the tent." } }],
  },
  {
    name: "tari", address: "12 Moss Road, Demo Valley",
    orders: [{ daysAgo: 0, status: "paid", items: { "timber-six": 1, "flint-450": 1 } }],
  },
  {
    name: "ivo", address: "66 Pine Lane, Demo Valley",
    orders: [{ daysAgo: 11, status: "collected", items: { "fern-long": 1 },
      review: { sku: "fern-long", stars: 3, body: "Quick to unfold at lunch stops, though I prefer more cushion for sleeping on rocky ground." } }],
  },
  {
    name: "sari", address: "27 Compass Way, Demo Valley", cart: { "grove-lg": 1 },
    orders: [{ daysAgo: 5, status: "delivered", items: { "northline-compact": 1 },
      review: { sku: "northline-compact", stars: 5, body: "The clear baseplate leaves the map readable and the short edge fits in my pocket." } }],
  },
  {
    name: "raka", address: "19 Creek Walk, Demo Valley",
    orders: [{ daysAgo: 13, status: "delivered", items: { "rill-500": 2, "larch-19": 2 },
      review: { sku: "rill-500", stars: 4, body: "Two bowls flatten neatly under our pot lid. The small size works well for breakfast." } }],
  },
];

export const questions = [
  ["talus-130", "Do both poles come with wrist loops?", "Yes, each grip has its own wrist loop."],
  ["bracken-long", "What is the length of the long bag?", "The long version is 195 cm."],
  ["fern-long", "Can I fold it shorter for a rest stop?", "Yes. Leave the unused panels folded together."],
  ["alder-1l", "Does this pot include a lid?", "A matching aluminum lid is included."],
  ["drift-large", "What are the inflated dimensions?", "The large pillow measures 45 by 30 cm."],
  ["timber-four", "How wide are the individual pockets?", null],
  ["flint-450", "Can I adjust the lamp angle while wearing it?", "Yes, the housing tilts on its mount."],
  ["sierra-double", "What is the packed length of the double hammock?", null],
] as const;
