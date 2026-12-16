import http from "k6/http";
import { check, sleep } from "k6";

const WEB_URL = (__ENV.WEB_URL || "http://127.0.0.1:5173").replace(/\/$/, "");
const API_URL = (__ENV.BASE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

export const options = {
  stages: [
    { duration: __ENV.K6_RAMP_UP || "3s", target: Number(__ENV.K6_VUS || 6) },
    { duration: __ENV.K6_HOLD || "8s", target: Number(__ENV.K6_VUS || 6) },
    { duration: "2s", target: 0 },
  ],
  thresholds: {
    http_req_failed: ["rate<0.02"],
    http_req_duration: ["p(95)<1500"],
  },
};

export default function () {
  const home = http.get(`${WEB_URL}/`);
  check(home, {
    "web root 200": (r) => r.status === 200,
    "contains GeoPulse title": (r) => (r.body || "").includes("GeoPulse"),
  });

  const loginRoute = http.get(`${WEB_URL}/login`);
  check(loginRoute, { "web /login SPA 200": (r) => r.status === 200 });

  const health = http.get(`${API_URL}/health`);
  check(health, { "backend /health 200": (r) => r.status === 200 });

  sleep(0.25);
}
