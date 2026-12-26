import http from "k6/http";
import { check } from "k6";

const BASE_URL = __ENV.API_URL || "http://127.0.0.1:3001";

export const options = {
    stages: [
        { duration: "10s", target: 10 },
        { duration: "10s", target: 120 },
        { duration: "20s", target: 120 },
        { duration: "10s", target: 0 },
    ],
    thresholds: {
        http_req_failed: ["rate<0.15"],
    },
};

export default function () {
    const response = http.get(`${BASE_URL}/api/products/search?q=test`);

    check(response, {
        "handled without 5xx": (result) => result.status < 500,
    });
}
