# 0106 — The plugin's files live in uploads/events-certificates

Status: accepted (2026-12-04). Asked by the WordPress.org plugin review of 0.71.

## Context

The plugin wrote files in several places: the import's state as `.json.php` files (`<?php exit; ?>` and JSON) and the files of a ZIP in the
temporary directory (which can fall back to `wp-content`), the fonts an Import brought in the core's fonts folder (with Font Library posts),
share images in `uploads/evcert-share` and the PDF engine's font metrics in `uploads/evcert-fonts`. The review asked for one folder named
for the plugin in uploads, no PHP file written, and private data protected from the web.

## Decision

Everything the plugin writes is under `wp_get_upload_dir()['basedir'] . '/events-certificates'` (`includes/storage.php`):

- `tmp/` — what an import is working on: its parts as plain JSON (0600) and the files of a ZIP, named by a keyed hash of the import's key
  (`Storage\private_name()`, HMAC with the site's auth salt), so a name gives nothing away; denied to the web by `.htaccess`
  (Apache) and unguessable elsewhere; deleted with the import, after a day by `BundleAdmin\forget_old()`, by Tools > cache and on uninstall.
- `fonts/` — the fonts an Import brought (`Fonts\keep_face()`, option `evcert_fonts`); the browser loads them. The Font Library is only read (0042).
- `share/` — share images (a cache). `cache/fonts/` — dompdf's font metrics (a cache).

Every folder has an empty `index.php`. Uninstall always removes `tmp/`, `share/` and `cache/`; with "delete all data" the whole folder and
the option `evcert_fonts`.

## Consequences

- Fonts brought by an Import no longer appear in the Fonts screen of WordPress; they appear in the plugin's font picker, and are removed
  with the plugin's data.
- No migration: 0.71 is the first version; the old folders were caches and temporary files.
