# syntax=docker/dockerfile:1
# Built from the repository root: docker build -f apps/voice-agent/Dockerfile .

# Debian, not Alpine: the native modules of LiveKit and ONNX need glibc.
FROM node:22-bookworm-slim AS base
ENV PNPM_HOME=/pnpm \
    COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN corepack enable
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/voice-agent/package.json apps/voice-agent/
COPY packages/voice-protocol/package.json packages/voice-protocol/
COPY packages/widget-core/package.json packages/widget-core/

FROM base AS build
COPY packages/eslint-config packages/eslint-config
COPY packages/typescript-config packages/typescript-config
RUN pnpm install --frozen-lockfile --ignore-scripts --filter "voice-agent..."
COPY packages/voice-protocol packages/voice-protocol
COPY packages/widget-core packages/widget-core
COPY apps/voice-agent apps/voice-agent
RUN pnpm --filter "voice-agent..." build

FROM base AS dependencies
# Claude Code is a binary in an optional dependency, one package per platform.
# pnpm also installs the musl one, 320 MB that Debian cannot run, and ONNX ships
# every system's library. The last line stops the build if Claude is missing.
RUN pnpm install --prod --frozen-lockfile --ignore-scripts --filter "voice-agent..." \
    && rm -rf node_modules/.pnpm/*musl* \
    && find node_modules/.pnpm -type d -path '*/onnxruntime-node/bin/napi-v*' \
        \( -name darwin -o -name win32 \) -prune -exec rm -rf {} + \
    && node_modules/.pnpm/@anthropic-ai+claude-agent-sdk-linux-*/node_modules/@anthropic-ai/*/claude --version

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production \
    VOICE_DATA_DIR=/data \
    VOICE_AGENT_PORT=3102
# LiveKit's native client reads the system certificates to open a wss:// address.
RUN apt-get update \
    && apt-get install -y --no-install-recommends ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=dependencies /app ./
COPY --from=build /app/packages/voice-protocol/dist packages/voice-protocol/dist
COPY --from=build /app/packages/widget-core/dist packages/widget-core/dist
COPY --from=build /app/apps/voice-agent/dist apps/voice-agent/dist
# Holds the speech models and the Claude sessions. The models are downloaded on
# the first start, not at build, because a volume mounted here can hide what the
# image has in this folder.
RUN mkdir -p /data && chown node:node /data
VOLUME /data
USER node
WORKDIR /app/apps/voice-agent
EXPOSE 3102
# LiveKit gives up on a start of over five minutes, so the download comes first.
CMD ["sh", "-c", "node dist/download-models.js && exec node dist/main.js start"]
