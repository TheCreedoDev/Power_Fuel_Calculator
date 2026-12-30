# Power and Fuel Cost Calculator

A TypeScript web app that estimates monthly and yearly spend on grid electricity and generator fuel, in naira.

It is a static site: no backend, database, API keys or secrets. Calculations run in the browser, and each user's inputs stay in their own browser.

## Server requirements

| Item | Requirement |
| --- | --- |
| OS | 64-bit Linux (e.g. Ubuntu 24.04 LTS) |
| CPU / RAM / disk | Suggested: 1 vCPU, 1 GB RAM, 5 GB free (mostly for the image build) |
| Software | Docker Engine with the Compose plugin |
| Inbound ports | 8080, or 80/443 behind a reverse proxy |
| Outbound access (build only) | Docker Hub and registry.npmjs.org, or internal mirrors |

## Deploy with Docker (recommended)

```bash
unzip power-fuel-calculator.zip
cd power-fuel-calculator
docker compose up -d --build
curl http://localhost:8080/healthz    # expected: ok
```

To use another port: `APP_PORT=9000 docker compose up -d --build`

The image build runs the tests and type check, and fails if either fails.

## Deploy without Docker

Build on a machine with Node.js 22.12 or newer:

```bash
npm ci
npm test
npm run build
```

Copy the contents of `dist/` to the web root of nginx, Apache or any static host. `nginx.conf` is a working example; change `listen` and `root` to suit the server.

## Production checklist

- Put the app behind HTTPS (load balancer, or a reverse proxy such as Nginx or Caddy with a TLS certificate).
- Monitor `GET /healthz` (provided by `nginx.conf`).
- Pin base image versions by digest if your policy requires repeatable builds.

## Operations

| Task | Command |
| --- | --- |
| Logs | `docker compose logs -f` |
| Status | `docker compose ps` |
| Stop | `docker compose down` |
| Update | Replace the source, then `docker compose up -d --build` |
| Roll back | Deploy the previous source release the same way |

## Local development

```bash
npm ci
npm run dev
```

## Project layout

| Path | Purpose |
| --- | --- |
| `src/calc.ts` | Calculation logic |
| `src/defaults.ts` | Default prices and sample appliances |
| `src/main.ts`, `index.html`, `src/style.css` | User interface |
| `tests/` | Unit tests |
| `Dockerfile`, `docker-compose.yml`, `nginx.conf` | Deployment |

## How it calculates

- Appliance kWh per month = watts x quantity x hours per day x days / 1000
- Grid cost = appliance kWh x grid share x tariff x (1 + VAT)
- Generator cost = litres per hour x running hours x days x fuel price + maintenance
- Generator unit cost = generator cost / (average load in kW x running hours x days)
- Overload warning when average load exceeds kVA x 0.8

Grid share, fuel use and average load are entered by the user, so results are estimates. The overload check uses average load and does not cover motor starting surges.

## Updating default prices

Edit `src/defaults.ts` and redeploy. Users who have already used the app keep their saved values until they press "Reset to defaults".

Starting values (late December 2026): Band A tariff 209.50 per kWh before VAT; petrol 1,200 and diesel 1,600 per litre. Fuel figures are rounded estimates, not official prices.
