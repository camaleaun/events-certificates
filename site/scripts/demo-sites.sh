#!/usr/bin/env bash
# Throwaway Studio sites for the screenshots (and a look at the product): one per case, never the development site.
# Each is made once, gets the plugin as committed (bin/demo/deploy.sh) and its made-up data (bin/demo/seed.php); the ids the
# screenshot manifest needs are written to site/.demo/<case>.json. Run from site/:
#
#   npm run demo-sites -- standalone|gatherpress [--fresh] [br]   (--fresh deletes the site and starts over; br makes the site of the Brazilian
#                                                                  community, evcert-demo-<case>-br, for the pt-BR screenshots)
#
# After a change of the design file format (what a block is called in a template), run it again with --fresh before `npm run screenshots`:
# the seed keeps the templates a site already has, so an old site keeps the old shape.
set -euo pipefail

case_="${1:?the case: standalone}"
fresh=""
lang="en"
for arg in "${@:2}"; do
	case "$arg" in
		--fresh) fresh="--fresh" ;;
		br) lang="br" ;;
		*) echo "Unknown option: $arg" >&2; exit 1 ;;
	esac
done
suffix=""
[ "$lang" = br ] && suffix="-br"
here="$(cd "$(dirname "$0")/.." && pwd)"
plugin="$(cd "$here/.." && pwd)"
path="${EVCERT_DEMO_ROOT:-$HOME/Studio}/evcert-demo-$case_$suffix"
port=""

case "$case_" in
	standalone|gatherpress) ;;
	*) echo "The demo site of '$case_' is not made yet." >&2; exit 1 ;;
esac

if [ "$fresh" = "--fresh" ] && [ -d "$path" ]; then
	studio site delete --path "$path" --files >/dev/null 2>&1 || true
	# What Studio leaves behind (a folder that is no WordPress site, from a run that was stopped) would make it refuse to create the site.
	[ -f "$path/wp-config.php" ] || rm -rf "$path"
fi
if [ ! -f "$path/wp-config.php" ]; then
	mkdir -p "$path"
	studio site create --path "$path" --name "Events Certificates demo: $case_$suffix" --skip-browser </dev/null
fi
studio site start --path "$path" --skip-browser >/dev/null 2>&1 || true

"$plugin/bin/demo/deploy.sh" "$path"
# The integration of the case, at the version the plugin is tested with.
if [ "$case_" = gatherpress ]; then
	studio wp --path="$path" plugin install gatherpress --version=0.37.0 --activate
fi
studio wp --path="$path" plugin activate events-certificates
# A neutral administrator: the admin bar shows no one's name in a screenshot.
studio wp --path="$path" user update 1 --display_name="Organizer" --nickname="Organizer" >/dev/null
out="$(studio wp --path="$path" eval-file "$plugin/bin/demo/seed.php" "$case_" "$lang" | tail -1)"
mkdir -p "$here/.demo"
printf '%s\n' "${out#EVCERT_DEMO }" > "$here/.demo/$case_$suffix.json"
echo "$case_$suffix: $(cat "$here/.demo/$case_$suffix.json")"
