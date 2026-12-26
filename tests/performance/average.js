import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.API_URL || "http://127.0.0.1:3001";

export const options = {
    stages: [
        { duration: "30s", target: 20 },
        { duration: "1m", target: 20 },
        { duration: "30s", target: 0 },
    ],
    thresholds: {
        http_req_duration: ["p(95)<600", "p(99)<1200"],
        http_req_failed: ["rate<0.05"],
    },
};

export default function () {
    const products = http.get(`${BASE_URL}/api/products?page=1&pageSize=12`);

    check(products, {
        "products ok": (result) => result.status === 200,
    });

    const search = http.get(`${BASE_URL}/api/products/search?q=phone`);

    check(search, {
        "search ok": (result) => result.status === 200,
    });

    sleep(0.5);
}
