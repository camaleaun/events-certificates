#!/usr/bin/env bash
# Plugin Check of the release zip as a person installs it: no hidden file in the zip, then the zip installed on the site and checked
# with no option and no exclusion. Any item fails, third-party code included (docs/decisions/0107). On a -dev or -rc version only
# stable_tag_mismatch is allowed (readme.txt's Stable tag stays on the last final).
#
#   bin/plugin-check-zip.sh <zip> [wp command…]
#   bin/plugin-check-zip.sh /tmp/evcert-release/events-certificates-0.71.zip studio wp   (from a clean Studio site's root)
#   bin/plugin-check-zip.sh <zip> --wp-env      (CI: the zip unpacked into .ci-release/ is the plugin of a wp-env site)
#
# The site needs Plugin Check (wp plugin install plugin-check --activate). Its CLI exits 0 even with findings: this reads them.
set -euo pipefail

zip="${1:?the path of the zip}"
shift
cmd=("$@")
[ ${#cmd[@]} -eq 0 ] && cmd=(wp)
slug="events-certificates"
plugin="$(cd "$(dirname "$0")/.." && pwd)"

if [ -f "$zip" ] && unzip -Z1 "$zip" | grep -E '(^|/)\.' >&2; then
	echo "The zip has hidden files (above)." >&2
	exit 1
fi

if [ "${cmd[0]}" = "--wp-env" ]; then
	# The unpacked zip replaces the plugin folder wp-env mounts (.wp-env.override.json), with Plugin Check from WordPress.org.
	rm -rf "$plugin/.ci-release" && mkdir -p "$plugin/.ci-release"
	unzip -q "$zip" -d "$plugin/.ci-release"
	printf '{ "plugins": [ "./.ci-release/%s", "https://downloads.wordpress.org/plugin/plugin-check.zip" ] }\n' "$slug" > "$plugin/.wp-env.override.json"
	(cd "$plugin" && npx wp-env start)
	cmd=(npx wp-env run cli wp)
else
	"${cmd[@]}" plugin deactivate "$slug" > /dev/null 2>&1 || true
	"${cmd[@]}" plugin delete "$slug" > /dev/null 2>&1 || true
	"${cmd[@]}" plugin install "$zip" --force --activate > /dev/null
fi
out="$("${cmd[@]}" plugin check "$slug" --format=csv 2>&1)" || true

allowed='^$'
version="$("${cmd[@]}" plugin get "$slug" --field=version 2>/dev/null || true)"
case "$version" in
	*-*) allowed='stable_tag_mismatch' ;;
esac
items="$(printf '%s\n' "$out" | grep -E ',(ERROR|WARNING),' | grep -vE "$allowed" || true)"
# Plugin Check ran on this plugin: its closing line is there (an error of WP-CLI or a missing Plugin Check lists no item either).
if ! printf '%s\n' "$out" | grep -qE 'Checks complete'; then
	printf '%s\n' "$out"
	echo "Plugin Check did not run on the plugin (above)." >&2
	exit 1
fi
if [ -n "$items" ]; then
	printf '%s\n' "$out"
	echo "Plugin Check listed items on the installed zip." >&2
	exit 1
fi
printf '%s\n' "$out" | grep -E 'Checks complete'
