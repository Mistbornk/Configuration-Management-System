# Docker Deployment Demo

This demo runs the backend behind an Nginx load balancer on one machine. It is
intended to demonstrate the Phase 1 / Phase 2 deployment concepts from the
system design document without requiring multiple servers.

For the production-oriented reverse proxy template, see:

```text
deploy/nginx.production.conf
```

The backend runs with `SPRING_PROFILES_ACTIVE=prod,demo`: `prod` keeps the app
close to the production runtime settings, while `demo` enables the
load-balancing inspection endpoint.

## Start

```bash
docker compose -f deploy/demo/compose.yml up --build --scale backend=3
```

If the Docker Compose v2 plugin is not installed, use the legacy command:

```bash
docker-compose -f deploy/demo/compose.yml up --build --scale backend=3
```

Services:

```text
Load balancer: http://127.0.0.1:8088
RabbitMQ UI:   http://127.0.0.1:15672
RabbitMQ user: cloudnative / cloudnative
```

## Stop

Stop the demo environment while keeping PostgreSQL and Redis data:

```bash
docker compose -f deploy/demo/compose.yml down
```

If the Docker Compose v2 plugin is not installed, use:

```bash
docker-compose -f deploy/demo/compose.yml down
```

Remove the demo containers and reset the demo data volumes:

```bash
docker-compose -f deploy/demo/compose.yml down -v
```

Use `down` after a normal demo. Use `down -v` only when you want to restart from
a clean database and cache.

## Load Balancing Demo

First verify the backend health endpoint through the load balancer:

```bash
curl http://127.0.0.1:8088/api/health
```

Call the system instance endpoint multiple times:

```bash
curl http://127.0.0.1:8088/api/system/instance
```

The `instanceId` value should change across requests when multiple backend
containers are running.

## Failure Demo

Stop one backend container:

```bash
docker compose -f deploy/demo/compose.yml ps backend
docker stop <backend-container-name>
```

Then call the load balancer again:

```bash
curl http://127.0.0.1:8088/api/system/instance
```

The service should continue responding through the remaining backend replicas.

## Scope

This is a single-machine deployment demo. It shows containerization, horizontal
backend replicas, a reverse proxy / load balancer, PostgreSQL, Redis, and a
message broker. It does not claim to provide true multi-machine high
availability, multi-region failover, database sharding, or Redis clustering.

The production pattern is:

```text
Users -> DNS / HTTPS -> Reverse Proxy -> Backend API replicas -> PostgreSQL / Neon
```

The current backend is JWT/stateless from the load balancer's perspective, so it
does not require sticky sessions.
