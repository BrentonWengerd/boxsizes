#!/usr/bin/env bash
# Build the Chrome zip and the signed Firefox release.
# The JWT is typed here and is not written to disk.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

echo "The JWT is not stored in this repository."
echo "For a push to main to sign Firefox on its own, add the same two values as"
echo "repository secrets named AMO_JWT_ISSUER and AMO_JWT_SECRET:"
echo "  https://github.com/BrentonWengerd/boxsizes/settings/secrets/actions"
echo

echo "Copy both from https://addons.mozilla.org/developers/addon/api/key/"
echo "The issuer has no spaces. It looks like user:20395003:475"
echo
read -r -p "AMO_JWT_ISSUER: " AMO_JWT_ISSUER
read -r -s -p "AMO_JWT_SECRET: " AMO_JWT_SECRET
echo
AMO_JWT_ISSUER="${AMO_JWT_ISSUER//[[:space:]]/}"
AMO_JWT_SECRET="${AMO_JWT_SECRET//[[:space:]]/}"
if [[ ! "${AMO_JWT_ISSUER}" =~ ^user:[0-9]+:[0-9]+$ ]]; then
  echo "That issuer is not a Mozilla API key. It must look like user:20395003:475 with no spaces."
  exit 1
fi
if [[ -z "${AMO_JWT_SECRET}" ]]; then
  echo "The JWT secret was empty."
  exit 1
fi
echo "Signing as ${AMO_JWT_ISSUER}"

if ! gh auth status >/dev/null 2>&1; then
  echo "GitHub CLI is not signed in. Run: gh auth login"
  exit 1
fi

chrome_version="$(node -p "require('./chrome/manifest.json').version")"
firefox_version="$(node -p "require('./firefox/manifest.json').version")"

already="$(node --input-type=module -e "
  import { readFileSync } from 'node:fs';
  const manifest = JSON.parse(readFileSync('firefox/manifest.json', 'utf8'));
  const updates = JSON.parse(readFileSync('firefox/updates.json', 'utf8'));
  const id = manifest.browser_specific_settings.gecko.id;
  const list = updates.addons?.[id]?.updates || [];
  process.stdout.write(list.some((item) => item.version === manifest.version) ? 'yes' : 'no');
")"
if [[ "$already" == "yes" ]]; then
  echo "Firefox ${firefox_version} is already in firefox/updates.json. Bump firefox/manifest.json first."
  exit 1
fi

echo
echo "Building dist/boxsizes-chrome-${chrome_version}.zip and the firefox folder."
npm run build

echo
echo "Asking Mozilla to sign Firefox ${firefox_version}. The first upload can take several minutes."
rm -rf web-ext-artifacts
(
  export WEB_EXT_API_KEY="$AMO_JWT_ISSUER"
  export WEB_EXT_API_SECRET="$AMO_JWT_SECRET"
  npm exec -- web-ext sign \
    --channel unlisted \
    --source-dir firefox \
    --artifacts-dir web-ext-artifacts
)
unset AMO_JWT_ISSUER AMO_JWT_SECRET

signed="$(ls -t web-ext-artifacts/*.xpi | head -1)"
node scripts/record-firefox-update.mjs "$signed"

if gh release view "chrome-v${chrome_version}" >/dev/null 2>&1; then
  echo "Chrome release chrome-v${chrome_version} already exists."
else
  gh release create "chrome-v${chrome_version}" "dist/boxsizes-chrome-${chrome_version}.zip" \
    --title "Chrome ${chrome_version}" \
    --notes "Copy this zip. Unzip it and load that folder in Chrome."
fi

gh release create "firefox-v${firefox_version}" "dist/boxsizes-${firefox_version}.xpi" \
  --title "Firefox ${firefox_version}" \
  --notes "Signed Firefox build. Installed copies read firefox/updates.json and install this file."

echo
echo "Chrome zip:  dist/boxsizes-chrome-${chrome_version}.zip"
echo "Firefox xpi: dist/boxsizes-${firefox_version}.xpi"
echo "updates.json now includes Firefox ${firefox_version}."
echo "Firefox reads that file from main, so it has to be pushed."
echo
echo "The Chrome zip and the Firefox xpi are already on the GitHub release."
echo "This commit is what GitHub's source download will contain: the extension source that was just built, together with firefox/updates.json."
read -r -p "Commit and push that source to main? [Y/n] " push_answer
if [[ "${push_answer}" == "" || "${push_answer}" == "y" || "${push_answer}" == "Y" ]]; then
  source_paths=(
    README.md
    package.json
    package-lock.json
    s.mapper.md
    assets
    chrome
    firefox
    scripts
    src
    test
  )
  if [[ -d docs ]]; then
    source_paths+=(docs)
  fi
  git add -- "${source_paths[@]}"
  if git diff --cached --name-only | grep -E '(^|/)(dist|web-ext-artifacts)/|\.amo-upload-uuid|(^|/)\.env|(^|/)credentials'; then
    echo "Refusing to commit build output or secrets."
    exit 1
  fi
  GIT_AUTHOR_NAME='Isaac Muliro' \
  GIT_AUTHOR_EMAIL='145613951+isaacmuliro@users.noreply.github.com' \
  GIT_COMMITTER_NAME='Isaac Muliro' \
  GIT_COMMITTER_EMAIL='145613951+isaacmuliro@users.noreply.github.com' \
  git commit -m "$(cat <<EOF
Record the Firefox ${firefox_version} update and put that source on main.

GitHub's source download is this commit. The Chrome zip and Firefox xpi are already on the release.
EOF
)"
  git push origin HEAD
else
  echo "Left the source and updates.json uncommitted. Firefox will not see ${firefox_version} until updates.json is on main, and a GitHub source download will not match this release."
fi
