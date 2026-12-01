import http from "k6/http";
import { check } from "k6";
export const options = {
  vus: 2,
  duration: "30s",
  thresholds: { checks: ["rate==1"] },
};
const base = __ENV.BASE_URL || "http://127.0.0.1:3100";
const origin = __ENV.WEB_ORIGIN || "http://127.0.0.1:3100";
const params = {
  headers: { "Content-Type": "application/json", Origin: origin },
  timeout: "180s",
};
export default function () {
  http.post(base + "/shop/session", "{}", params);
  const reply = http.post(
    base + "/assistant/turn",
    JSON.stringify({ message: "Find a waterproof backpack under $100" }),
    params,
  );
  check(reply, {
    "MCP search completed": (r) =>
      r.status === 200 &&
      r.body.includes('"done":true') &&
      r.body.includes("summit-navy"),
  });
}
