#!/usr/bin/env bash
# Builds the production image and checks that it answers on the port that Kubernetes uses, without
# compressing (next.config.mjs turns it off, because it holds back the live results).
set -euo pipefail
cd "$(dirname "$0")/.."
port=$(sed -n 's/.*containerPort: \([0-9]*\).*/\1/p' kubernetes/deployments/web.yaml)
docker build -t rpl-web-check .
container=$(docker run -d --rm -p "127.0.0.1::$port" rpl-web-check)
trap 'docker stop "$container" >/dev/null; docker image rm rpl-web-check >/dev/null' EXIT
address=$(docker port "$container" "$port" | head -1)
for _ in $(seq 30); do
  if [ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' "http://$address/")" = 200 ]; then
    if curl -s -o /dev/null -D - -H 'Accept-Encoding: gzip' "http://$address/login" | grep -qi '^content-encoding'; then
      echo "The image compresses its answers: is next.config.mjs in it?" >&2
      exit 1
    fi
    echo "OK: the image answers on port $port, uncompressed"
    exit 0
  fi
  sleep 1
done
echo "The image doesn't answer on port $port, the one in kubernetes/deployments/web.yaml" >&2
docker logs "$container" >&2
exit 1
