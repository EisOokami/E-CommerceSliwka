import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.API_URL || "http://127.0.0.1:3001";

export const options = {
    vus: 5,
    duration: "20s",
    thresholds: {
        http_req_duration: ["p(95)<500", "p(99)<1000"],
        http_req_failed: ["rate<0.05"],
    },
};

export default function () {
    const response = http.get(`${BASE_URL}/api/products?page=1&pageSize=12`);

    check(response, {
        "products status 200": (result) => result.status === 200,
    });

    sleep(0.5);
}
