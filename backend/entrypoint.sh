#!/bin/sh
# Refuses to start the container's main process as root (defense in depth beside the
# image's non-root USER). It cannot stop an operator who overrides --entrypoint.
if [ "$(id -u)" = "0" ]; then
    echo "ERROR: This container must not be run as root. Run as the image's non-root user." >&2
    exit 1
fi

exec "$@"
