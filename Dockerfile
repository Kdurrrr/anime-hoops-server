# An Anime Hoops game server in a container, for the free hosts that run one from a Git repo (Render, Koyeb) -
# docs/anime/SERVERS.md. Built from the folder deploy/docker/bundle.ps1 makes (the game files + this file at its root).
# Those hosts sleep when nobody plays; the other servers wake it when a player is sent back (wake: true in
# deploy/servers.json).
FROM node:22-alpine
WORKDIR /app
COPY server.js anime.html index.html ./
COPY server ./server
COPY src ./src
COPY assets ./assets
COPY athletes ./athletes
COPY deploy/cloudflare/origins.js ./deploy/cloudflare/origins.js
# PORT comes from the host (Render 10000, Koyeb 8000). Behind their proxy every player arrives from the proxy, so the
# per-address limit is raised; the pages that may play here are the same as on every other server.
ENV NODE_ENV=production HOST=0.0.0.0 PUBLIC=1 MAX_PER_ADDRESS=64 SERVER_NAME="FREE SERVER" \
    EXTRA_ORIGINS="https://anime-hoops.gigosmud1.workers.dev, https://kdurrrr.github.io, https://*.googleusercontent.com, https://script.google.com, null"
CMD ["node", "server.js"]
