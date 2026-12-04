# 0107 — Third-party libraries are patched to pass Plugin Check

**Status:** Accepted (2026-12-04). Amends [0032](0032-third-party-libraries.md).

## Context

Plugin Check on the release zip installed on a clean site, with no option, listed 214 items, all in the copied libraries
(`includes/third-party/`): escaping in exception messages and debug output (dompdf, php-font-lib, php-svg-lib, php-css-parser,
php-qrcode, php-settings-container), files that run code when loaded, filesystem and debug functions, unprefixed globals, and the
generated autoloader. A `.pcpignore` only helps when the person ticks "Use .pcpignore", and the file itself is a `hidden_files`
error otherwise. The owner's rule: Plugin Check of the installed zip lists nothing, third-party code included, with no option.
Same libraries, one for one (fewer packages is a later plan).

## Decision

- **The libraries are fixed with patches**, `patches/composer/<vendor>-<package>.patch`, applied in `vendor/` by
  `cweagans/composer-patches` 1.7.3 (2.x needs PHP 8; the platform is 7.4), in `require` because the release installs `--no-dev`,
  with `composer-exit-on-patch-failure`. `bin/deps.php` then copies and renames them as before (0032). composer-patches is a
  Composer plugin and is not copied.
- **What is fixed and what is annotated.** WordPress is loaded whenever these libraries run (only the plugin calls them), so:
  - exception messages and debug prints are escaped (`esc_html()`; line numbers and error codes as `(int)`);
  - files that run code when loaded get a direct-access guard (the two php-css-parser alias files, which Composer's autoloader loads
    before WordPress in development, exit only when Composer is not there);
  - `is_writable()` and `strip_tags()` become `wp_is_writable()` and `wp_strip_all_tags()`; php-css-parser's alias no longer keeps
    an unprefixed global;
  - a `// phpcs:ignore <sniff> -- reason` only where the change would be wrong: the PDF's bytes sent as a stream, dompdf's own
    documented global and static properties set at load, html5's stream functions and two silenced deprecations of its own API.
  - php-font-lib's font type under a namespace prefix, the one change before (in `evcert_deps_patches()`), is now a patch too.
- **Each changed library says so**: the copy step writes a `README.md` into it (what was changed and why, the files each patch
  touches, from `composer.json`'s `extra.patches`), and the changed files of the LGPL libraries (dompdf, php-font-lib, php-svg-lib)
  start with a "Modified for Events Certificates" line. composer-patches' `PATCHES.txt` and every hidden file are left out.
- **The generated autoloader** starts with `defined( 'ABSPATH' ) || exit;`.
- **JS**: the changes are in `patches/npm/<name>@<version>.json` (`file`, `replace`, `with`, `why`), applied by
  `bin/third-party-js.mjs` to the copy after the SHA-256 check of the published file (never to `node_modules`); a patch for a
  version not shipped, or without a why, stops the build. Today: jsPDF's pdfobject CDN address.
- **Gates**: `composer phpcs:third-party` (`tests/phpcs-third-party.xml`, the sniffs Plugin Check reports, over the copy) in
  `composer check`; `bin/package.sh` stops on a hidden file in the zip; `bin/plugin-check-zip.sh` installs the zip (or, in CI with
  `--wp-env`, mounts it unpacked) and fails on any item, with only `stable_tag_mismatch` allowed on a `-dev`/`-rc` version; the
  Tests workflow and release.yml run it. No `.pcpignore` anywhere.

## Consequences

- A library update can break a patch: `composer install` stops, and the patch is made again (bin/README.md says how).
- Escaping changes the text of messages, never what the libraries do.
- The libraries call WordPress functions: tests that load them in bare PHP use `tests/php/fixtures/wp-shim.php`.
