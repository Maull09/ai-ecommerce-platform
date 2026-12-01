import http from "k6/http";
import { check } from "k6";
export const options = {
  scenarios: {
    catalog: {
      executor: "constant-arrival-rate",
      rate: Number(__ENV.RATE || 10),
      timeUnit: "1s",
      duration: __ENV.DURATION || "30s",
      preAllocatedVUs: 15,
      maxVUs: 100,
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<250"],
    http_req_failed: ["rate<0.005"],
    checks: ["rate==1"],
  },
};
export default function () {
  const response = http.get(
    (__ENV.BASE_URL || "http://127.0.0.1:3100") +
      "/shop/products?category=Packs",
  );
  check(response, {
    "published packs returned": (r) => r.status === 200 && r.json().length > 0,
  });
}
