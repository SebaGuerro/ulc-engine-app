#!/bin/sh
# Saves the Google sign-in client ID and secret into the Vercel project (Preview + Production), hidden input.
#   sh scripts/set_google_oauth.sh
cd "$(dirname "$0")/.." || exit 1
printf "Google Client ID, then Enter: "; read -r ID
printf "Google Client secret (input hidden), then Enter: "; stty -echo; read -r SECRET; stty echo; printf "\n"
[ -z "$ID" ] || [ -z "$SECRET" ] && { echo "Empty value. Nothing saved."; exit 1; }
for ENVN in preview production; do
  npx --yes vercel@latest env rm AUTH_GOOGLE_ID "$ENVN" --yes >/dev/null 2>&1
  npx --yes vercel@latest env rm AUTH_GOOGLE_SECRET "$ENVN" --yes >/dev/null 2>&1
  printf '%s' "$ID" | npx --yes vercel@latest env add AUTH_GOOGLE_ID "$ENVN" "" --yes >/dev/null 2>&1
  printf '%s' "$SECRET" | npx --yes vercel@latest env add AUTH_GOOGLE_SECRET "$ENVN" "" --sensitive --yes >/dev/null 2>&1
done
npx --yes vercel@latest env ls 2>/dev/null | grep -E "AUTH_GOOGLE" && echo "Saved. Tell Claude: Google saved."
