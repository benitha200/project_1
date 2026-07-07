#!/bin/bash
set -euo pipefail

vars=(
  KAMAL_REGISTRY_USERNAME
  KAMAL_REGISTRY_PASSWORD
  NEXT_PUBLIC_DEFAULT_API
)

# Output files
ENV_FILE=".env"
KAMAL_FILE=".kamal/secrets-common"


# Empty the files before writing (optional, only if you want to overwrite)
: > "$ENV_FILE"
: > "$KAMAL_FILE"

# Write each variable to both files
for var in "${vars[@]}"; do
  value="${!var:-}"
  echo "$var=$value" >> "$ENV_FILE"
  echo "$var=$value" >> "$KAMAL_FILE"
done

echo "Secrets written to $ENV_FILE and $KAMAL_FILE"
