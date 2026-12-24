# Phase 9 - Observability and React Dashboard

## Prometheus metrics
Gateway aur control plane dono /metrics expose karte hain:
flowguard_http_requests_total, flowguard_http_request_duration_seconds,
flowguard_rate_limited_total, flowguard_ip_blocked_total,
flowguard_circuit_open_total, plus default Node metrics.
Labels bounded hain (service/method/status class), tenant/API-key
labels nahi — cardinality control ke liye.

Grafana ke liye infra/grafana-dashboard.json import karo, Prometheus
datasource http://localhost:9090 par point karo, scrape target
gateway :4000/metrics aur control plane :4001/metrics.

## Dashboard
React dashboard real APIs par chalta hai, koi dummy data nahi:
Login/Register, Overview, Traffic Analytics, API Keys, Policies,
IP Blocks + audit log, Services/Routes, Tenant Settings + plans.
Run: cd frontend && npm run dev (http://localhost:5173)
