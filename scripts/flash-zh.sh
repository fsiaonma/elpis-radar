#!/usr/bin/env bash
# Only needed when new English copy is waiting. The original snapshot is already live.
set -euo pipefail
cache="${RUNNER_TEMP:?}/flash-zh"
bin="$(mktemp -d)"
mkdir -p "$cache"
download() {
  local file="$cache/$1"
  if ! test -f "$file"; then
    curl -fsSL --proto '=https' --max-time 60 "$2" -o "$file.tmp"
    mv "$file.tmp" "$file"
  fi
  echo "$3  $file" | sha256sum -c -
}
download engine.tgz \
  'https://github.com/ggml-org/llama.cpp/releases/download/b13866/llama-b13866-bin-ubuntu-x64.tar.gz' \
  d08b17a5361a6588b59d56caddc4d4677d2cb86c7857328612577e095db7e243
download translation.gguf \
  'https://huggingface.co/tencent/HY-MT1.5-1.8B-GGUF/resolve/265b2e615a7dc9b06c435dc878829ad99a512ba2/HY-MT1.5-1.8B-Q4_K_M.gguf' \
  4383ac0c3c8e476de98ff979c2a3f069f8c4fb385e7860cf2d28da896cc477c7
tar xzf "$cache/engine.tgz" -C "$bin" --strip-components=1
"$bin/llama-server" --model "$cache/translation.gguf" --host 127.0.0.1 --port 18089 \
  --ctx-size 4096 --parallel 1 --threads 4 --no-webui --no-warmup > "$bin/server.log" 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for attempt in {1..30}; do
  if ! kill -0 "$pid"; then tail -20 "$bin/server.log"; exit 1; fi
  if curl -fs --max-time 1 http://127.0.0.1:18089/health >/dev/null; then
    node scripts/flash.mjs --translate
    exit 0
  fi
  sleep 1
done
echo "::warning::翻译启动超时，快讯原文已发布"
