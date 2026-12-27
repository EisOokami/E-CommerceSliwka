# Changelog

# [0.19.0-dev.2](https://github.com/EisOokami/E-CommerceSliwka/compare/v0.19.0-dev.1...v0.19.0-dev.2) (2026-12-27)


### Bug Fixes

* Fixed 4xx error middleware handling, expired token 503 response and unused import ([eb0786e](https://github.com/EisOokami/E-CommerceSliwka/commit/eb0786e574d9006e2d9327252718224af845b226))
* Fixed CI actionlint/E2E/audit failures and Gitleaks test fixture false positives ([14d0040](https://github.com/EisOokami/E-CommerceSliwka/commit/14d00401e7a1044885cfcdbb05ba02c76486efa5))
* Fixed CI workflow actionlint/E2E issues and Gitleaks test fixture false positives ([9adcff8](https://github.com/EisOokami/E-CommerceSliwka/commit/9adcff8528e48a1f245ebb1b60a1c10af621ebce))


### Features

* Added checkout session cancellation, coupon discount details in order history and Stripe image URL validation ([367734e](https://github.com/EisOokami/E-CommerceSliwka/commit/367734e0c2bdba9568e36ea0d10c481eab341a7d))
* Added CLI script for creating the initial super admin account ([3120664](https://github.com/EisOokami/E-CommerceSliwka/commit/31206647368c51275d36cb306b7169e3c32a6692))
* Added Dockerfile, Docker Compose and Grafana/Loki/Promtail log monitoring stack ([23d82b6](https://github.com/EisOokami/E-CommerceSliwka/commit/23d82b69e10a4bfb10dda87ba5ba1501f5f84d92))
* Added OpenAPI 3.1.0 specification and Swagger UI documentation ([c3d3365](https://github.com/EisOokami/E-CommerceSliwka/commit/c3d3365c7e23f4f03eab05c96a1f4498471f7fed))
* Added reversible AES-256-GCM email encryption and HMAC blind indexes ([b6b9e95](https://github.com/EisOokami/E-CommerceSliwka/commit/b6b9e95992399ee7863dded864471fdd3673d633))
* Added showOnHome product flag, productInfos validation and admin catalog updates ([ed9a411](https://github.com/EisOokami/E-CommerceSliwka/commit/ed9a411be8b72f5c86c55e4a7f6ab7d55f462300))
* Added structured Pino logging, security audit middleware and BFF client IP forwarding ([4e7d82d](https://github.com/EisOokami/E-CommerceSliwka/commit/4e7d82d0b48ff3d05b3a2316649b2857a1cbe320))
* Improved storefront WCAG 2.1/2.2 AA accessibility and legal content ([5dc2323](https://github.com/EisOokami/E-CommerceSliwka/commit/5dc232340482be146fd277bcc594f2a2a09de33e))

# [0.19.0-dev.1](https://github.com/EisOokami/E-CommerceSliwka/compare/v0.18.0...v0.19.0-dev.1) (2026-12-21)


### Bug Fixes

* Changed the accessToken cookie sameSite attribute to lax ([48c4ed2](https://github.com/EisOokami/E-CommerceSliwka/commit/48c4ed26308b130636742c202de6cc316b2bf2a5))
* Fixed a bug where admin MFA and password endpoints rejected a step-up version of zero ([1fbc751](https://github.com/EisOokami/E-CommerceSliwka/commit/1fbc751e22db59c34ce81839388c2d4cf184f8bb))
* Improved review image validation, preview cleanup and per-image uploads ([5cca1e8](https://github.com/EisOokami/E-CommerceSliwka/commit/5cca1e8d8b5788640ffc1868137ec721fba340c1))


### Features

* Added BFF shared secret support for forwarding client IP addresses ([b288343](https://github.com/EisOokami/E-CommerceSliwka/commit/b2883432b4a86c7d522ecd49fa5057b4260126d0))
* Added checkout session cancellation on the cancel page and improved the checkout loading state ([f94221a](https://github.com/EisOokami/E-CommerceSliwka/commit/f94221a14a0e9d77bd2e99b44f0849c07da00a79))
* Added coupon discounts, product links and updated layout in the OrderCard component ([19f8b97](https://github.com/EisOokami/E-CommerceSliwka/commit/19f8b979e85b4e9fa4ef25bcfdce866ad3bf1b19))
* Added review photos display to the admin panel ([a288c7e](https://github.com/EisOokami/E-CommerceSliwka/commit/a288c7edb7cbc13b0054293c42358b7ef46fa67a))
* Added showOnHome filtering, delivery validation, spec icon select and product-scoped images to the admin panel ([14701da](https://github.com/EisOokami/E-CommerceSliwka/commit/14701dae5c5d9742cbae5f84ee4a950e3773243f))
* Added the SupportContact component and replaced the footer contact email with a placeholder ([cd74314](https://github.com/EisOokami/E-CommerceSliwka/commit/cd743144325b4ebc30c3ad688daa13ce81229e80))
* Disabled unavailable variants in ColorSelector and OptionsSelector components ([eb5aa8b](https://github.com/EisOokami/E-CommerceSliwka/commit/eb5aa8bdf900e0ad1b19751a5b3d1c2d0b6049b4))
* Redesigned the account settings and order history pages ([693b78c](https://github.com/EisOokami/E-CommerceSliwka/commit/693b78c40af438b03a54c3c7a6293ce2e04f6ff1))
* Redesigned the authentication pages and added a showcase slider to the AuthShell component ([4cade28](https://github.com/EisOokami/E-CommerceSliwka/commit/4cade28cbfe11b38075a51a2ab817a55df05ac9a))
