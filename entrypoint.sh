#!/bin/sh
find /web/.next -type f -name "*.js" -exec \
  sed -i "s|NEXT_PUBLIC_API_PLACEHOLDER|${NEXT_PUBLIC_DEFAULT_API}|g" {} \;
exec "$@"