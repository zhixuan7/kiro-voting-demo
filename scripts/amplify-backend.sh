#!/usr/bin/env bash
(
  # Include shared Lambda imports, dependencies and build configuration.
  set -eo pipefail
  fingerprint=$(git ls-tree -r HEAD -- amplify shared package.json package-lock.json 'tsconfig*.json' amplify.yml scripts/amplify-backend.sh .npmrc | sha256sum | cut -d' ' -f1)
  key="bookspaceBackend$(printf '%s' "$AWS_APP_ID/$AWS_BRANCH" | sha256sum | cut -c1-16)"
  previous=$(envCache --get "$key" || true)
  if [ -n "$fingerprint" ] && [ "$previous" = "$fingerprint" ] && [ "${FORCE_BACKEND_DEPLOY:-0}" != 1 ]; then
    echo "BookSpace backend unchanged. Reusing deployed outputs."
    npx ampx generate outputs --branch "$AWS_BRANCH" --app-id "$AWS_APP_ID" --out-dir .
  else
    echo "Deploying BookSpace backend."
    envCache --set "$key" pending
    npx ampx pipeline-deploy --branch "$AWS_BRANCH" --app-id "$AWS_APP_ID" || exit 1
    envCache --set "$key" "$fingerprint"
  fi
)
