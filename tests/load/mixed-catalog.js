import http from "k6/http";
import { check } from "k6";
const rate = Number(__ENV.RATE || 10);
export const options = {
  scenarios: {
    reads: {
      executor: "constant-arrival-rate",
      rate,
      timeUnit: "1s",
      duration: __ENV.DURATION || "30s",
      preAllocatedVUs: Math.min(150, Math.max(20, Math.ceil(rate / 2))),
      maxVUs: 180,
    },
  },
  thresholds: {
    checks: ["rate==1"],
    http_req_failed: ["rate<0.005"],
    http_req_duration: ["p(95)<250"],
    dropped_iterations: ["count==0"],
  },
};
const queries = [
  "category=Packs",
  "query=waterproof",
  "query=training&maxCents=5000",
  "available=yes",
  "category=Load%20fixtures&maxCents=8000",
];
export default function () {
  const response = http.get(
    __ENV.BASE_URL + "/shop/products?" + queries[__ITER % queries.length],
  );
  check(response, {
    "catalog query succeeded": (r) => r.status === 200 && r.json().length > 0,
  });
}
