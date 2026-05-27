# Production-Like Docker Compose

This stack is the practical local version of the target system architecture:

```text
Browser
  -> Reverse Proxy / Load Balancer
      -> Frontend static container
      -> Backend API replicas
          -> PostgreSQL
```

It uses common production building blocks without requiring Kubernetes:

- Nginx as the public reverse proxy / load balancer
- React + Vite built into static files served by Nginx
- Spring Boot backend containers
- PostgreSQL as the source-of-truth database
- Docker Compose health checks
- same-origin frontend API calls through `/api/*`

## Start

```bash
docker compose -f deploy/production-like/compose.yml up --build --scale backend=2
```

Open:

```text
http://127.0.0.1:8090
```

Check the backend health endpoint through the reverse proxy:

```bash
curl http://127.0.0.1:8090/api/health
```

## Stop

Keep database data:

```bash
docker compose -f deploy/production-like/compose.yml down
```

Reset database data:

```bash
docker compose -f deploy/production-like/compose.yml down -v
```

## Why This Stack Exists

The regular local dev setup runs frontend and backend on separate ports:

```text
Frontend: http://127.0.0.1:5173
Backend:  http://127.0.0.1:8080
```

That is good for development, but production usually exposes one public entry:

```text
https://config.company.com
```

The reverse proxy then routes traffic:

```text
/api/* -> backend API pool
/*     -> frontend static app
```

This stack validates that routing model before moving to a managed cloud
platform.

## Backend Scaling

The backend uses JWT authentication and stores source-of-truth state in
PostgreSQL. It does not require sticky sessions, so multiple backend containers
can be balanced behind Nginx:

```bash
docker compose -f deploy/production-like/compose.yml up --build --scale backend=3
```

The `backend_api_pool` upstream uses Docker DNS and `least_conn` balancing.

## Production Notes

Before using this pattern outside local/demo environments:

- replace `JWT_SECRET`
- replace default database credentials
- move secrets into your platform's secret manager
- use managed PostgreSQL, such as Neon, for production data
- terminate TLS at the cloud load balancer, CDN, or reverse proxy
- restrict `CORS_ALLOWED_ORIGINS` to the real frontend domain
- add centralized logs and uptime monitoring

