#!/bin/bash
# Pushes this project to your GitHub repository. Your token is typed here, used once and never saved.
cd "$(dirname "$0")" || exit 1
echo "GitHub username (example: sitaraowner):"; read -r GU
echo "Repository name (example: sitara-royale):"; read -r GR
echo "Paste your GitHub token (nothing shows while you paste), then press Enter:"; read -rs GT; echo
[ -z "$GU" ] || [ -z "$GR" ] || [ -z "$GT" ] && { echo "Something was empty. Run the script again."; exit 1; }
git config user.email "sitara@example.com"; git config user.name "Sitara Royale"
git branch -M main
git -c credential.helper= push "https://${GU}:${GT}@github.com/${GU}/${GR}.git" main && echo "DONE: https://github.com/${GU}/${GR}" || echo "FAILED: check the username, repository name and token."
unset GT
