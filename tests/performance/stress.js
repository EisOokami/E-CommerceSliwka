import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.API_URL || "http://127.0.0.1:3001";

export const options = {
    stages: [
        { duration: "30s", target: 50 },
        { duration: "1m", target: 100 },
        { duration: "30s", target: 0 },
    ],
    thresholds: {
        http_req_duration: ["p(95)<1500"],
        http_req_failed: ["rate<0.10"],
    },
};

export default function () {
    const response = http.get(`${BASE_URL}/api/products/categories`);

    check(response, {
        "categories ok": (result) =>
            result.status === 200 || result.status === 429,
    });

    sleep(0.2);
}
