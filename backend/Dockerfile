# Stage 1: Builder
FROM docker.io/golang:alpine AS builder
WORKDIR /app

RUN sed -i 's/https/http/' /etc/apk/repositories && apk add --no-cache gcc musl-dev libwebp-dev

COPY go.mod go.sum ./
ENV GOTOOLCHAIN=auto
RUN go mod download

COPY . .

# Build production binary with CGo enabled for WebP support
RUN CGO_ENABLED=1 GOOS=linux go build -ldflags="-s -w" -o /server ./cmd/server

# Stage 2: Development Target with Air Hot Reload
FROM docker.io/golang:alpine AS dev
WORKDIR /app

RUN sed -i 's/https/http/' /etc/apk/repositories && apk add --no-cache gcc musl-dev libwebp-dev

# Install Air for hot-reload
RUN go install github.com/air-verse/air@v1.61.7

COPY go.mod go.sum ./
ENV GOTOOLCHAIN=auto
RUN go mod download

COPY . .
ENV GOCACHE=/tmp/.go-build GOPATH=/tmp/go
EXPOSE 4000
CMD ["air", "-c", ".air.toml"]

# Stage 3: Minimal Production Runtime
FROM alpine:3.21 AS runner
ARG APP_VERSION=dev
ARG APP_COMMIT_SHA=local
ARG APP_IMAGE_TAG=dev
ENV APP_VERSION=$APP_VERSION \
    APP_COMMIT_SHA=$APP_COMMIT_SHA \
    APP_IMAGE_TAG=$APP_IMAGE_TAG
RUN sed -i 's/https/http/' /etc/apk/repositories && apk add --no-cache ca-certificates tzdata libwebp

RUN addgroup -S appgroup -g 10001 && \
    adduser -S appuser -G appgroup -u 10001

WORKDIR /app
COPY --from=builder --chown=appuser:appgroup /server /app/server

USER appuser
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD wget --spider -q http://localhost:4000/health || exit 1

CMD ["/app/server"]
