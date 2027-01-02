# Deploying Barnyard Alibis

One Node process serves the built client and the WebSocket rooms on one port. No database, no accounts, nothing written to disk. Rooms live in memory: restarting the process ends running rounds.

Browsers only allow pointer lock, clipboard and `wss://` reliably on a secure page, so public servers need HTTPS.

## Build and run

```bash
npm ci
npm run build          # dist/public (client) + dist/server.mjs
PORT=8787 node dist/server.mjs
```

`dist/server.mjs` needs the `ws` package next to it: keep `node_modules`, or run `npm ci --omit=dev` on the server.

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8787` | HTTP and WebSocket port |
| `HOST` | `0.0.0.0` | Interface to listen on; use `127.0.0.1` behind a proxy on the same machine |
| `TRUST_PROXY` | off | Set to `1` behind a reverse proxy, so limits count visitors instead of the proxy. Never set it when the port is open to the internet: anyone could fake the header |
| `ADDRESS_HEADER` | none | For several proxies in a row: the header in which the outermost one names the visitor, e.g. `CF-Connecting-IP` behind Cloudflare. Only read together with `TRUST_PROXY=1`. Without it everybody behind the tunnel counts as one address and shares one limit of 64 connections (two per player) |
| `ORIGINS` | same host | Comma-separated extra page origins allowed to open a socket, e.g. `https://play.example.com` |
| `MAX_ROOMS` | `200` | Rooms at once. One address may have a tenth of them open (at least 3), and a lobby with one person in it is given away after 30 minutes |

`GET /health` returns `{ ok, rooms, players, load, frozenMs, draining }`. `load` is the share of the 50 ms tick in use; keep it below about 0.5. `frozenMs` is how long all rounds together stood still because the machine gave the process no time; rounds last that much longer. `draining` is true while the server finishes its last rounds.

**Stopping.** On `SIGTERM` the server takes no new rooms, sends idle tables to its successor and lets running rounds finish, for up to `DRAIN_MS` (default 720 000, a little more than the longest round). Give the supervisor a little more patience than that. `Ctrl+C` stops at once.

**Log.** One line of JSON per finished round on standard output, without names, addresses or room codes. Count them to see how balanced the game is for real people.

## HTTPS / WSS with Caddy (certificates are automatic)

```caddyfile
play.example.com {
    reverse_proxy 127.0.0.1:8787
}
```

Start the game with `HOST=127.0.0.1 TRUST_PROXY=1`. The client opens `wss://` by itself when the page is `https://`; there is nothing to configure.

## HTTPS / WSS with nginx

```nginx
server {
    listen 443 ssl;
    http2 on;
    server_name play.example.com;
    ssl_certificate     /etc/letsencrypt/live/play.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/play.example.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:8787;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 60s;
        proxy_buffering off;
    }
}
```

`Host` must reach the game unchanged, otherwise the same-origin check refuses the socket. If you cannot do that, list the public address in `ORIGINS`.

## Kubernetes and Argo CD (how the public game runs)

`.github/workflows/release.yml` checks the code, builds the image, runs it with the cluster's restrictions, lets two players start a round in it (`deploy/check.mjs`), publishes `ghcr.io/nguyenbinhanltv/find-animals:<commit>`, and writes the manifest rendered from `k8s/` to the branch `deploy`. Argo CD follows that branch.

```bash
kubectl apply -f deploy/argocd-application.yaml      # once: tell Argo CD about the game
node deploy/check.mjs https://find-animals.alandev.io.vn   # files, sockets and a round, from outside
```

- **Who may do what:** Argo CD has a project of its own for the game (one repository, one namespace, four kinds). The pod accepts nothing but the ingress and calls nobody. In CI, the job that runs npm packages can only read.
- **Known gap:** somebody who reaches the ingress without Cloudflare, such as a machine on the same home network, can write any address into `CF-Connecting-IP` and so dodge the per-visitor limits. Nothing else depends on that header.
- **Going back:** revert the last commit on `deploy`.
- **One pod only.** Rooms live in its memory. A release waits for running rounds (`terminationGracePeriodSeconds: 740`), and idle tables meet again on the new pod under the same code. For those minutes two pods run, each with its own rooms.
- **Voices** use a second WebSocket, `/voice`, on the same port and host. Nothing has to be opened for it. Without https browsers give no microphone, except on `localhost`.
- **Address:** traffic comes through a Cloudflare Tunnel. The host name has to exist there; the certificate comes from cert-manager over DNS and needs nothing else.
- **`MAX_ROOMS` is 20 in the cluster.** A full room of eight cost up to 4 % of the tick budget in the load test, and all rooms share one thread. Watch `load` in `/health` before raising it.

## Keeping it running (systemd)

```ini
[Unit]
Description=Lo Duoi
After=network.target

[Service]
WorkingDirectory=/srv/lo-duoi
ExecStart=/usr/bin/node dist/server.mjs
Environment=HOST=127.0.0.1 PORT=8787 TRUST_PROXY=1 NODE_ENV=production
Restart=always
DynamicUser=yes
NoNewPrivileges=yes

[Install]
WantedBy=multi-user.target
```

## Container

The [Dockerfile](../Dockerfile) builds client and server and runs as an ordinary user with a read-only disk.

```bash
docker build -t lo-duoi . && docker run --rm --read-only -p 8787:8787 lo-duoi
```

Platforms that terminate TLS for you work as they are, provided they support WebSockets and keep **one** instance: a room exists in one process only. With several instances, route by room code or stay at one. Set `TRUST_PROXY=1` there as well.

## Sub-path hosting

All client URLs are relative, so `https://example.com/lo-duoi/` works when the proxy strips the prefix and forwards `/lo-duoi/ws` to `/ws` and `/lo-duoi/voice` to `/voice`.

## Playing with friends at home

`npm start`, then open `http://<your LAN address>:8787` on the other machines. Plain HTTP works on a local network; if a browser refuses to capture the mouse there, use one of the HTTPS set-ups above.
