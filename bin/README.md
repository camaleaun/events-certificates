# bin

| File | What it does |
|---|---|
| `plugin-check.sh` | Runs Plugin Check on what ships (the files `.distignore` leaves out are left out of the check). |
| `plugin-check-zip.sh` | Plugin Check of the release zip installed on a site, with no option: fails on any item, third-party code included (`--wp-env` in CI). |
| `package.sh` | Makes the release zip from HEAD: `git archive` plus the folders the build makes (`build*/`, `assets/css`, `assets/js`, `assets/third-party`, `includes/third-party`), without source maps. |
| `install.sh` | After cloning: composer and npm packages, the third-party libraries and the build. |
| `deps.php`, `deps-lib.php` | `wp --require=bin/deps.php evcert deps`: copies the runtime packages of `composer.lock` into `includes/third-party/` under the `EventsCertificate\Vendor\` prefix, with their autoloader (tested by `DepsTest`). |
| `third-party-js.mjs` | Copies jsPDF, JSZip and SheetJS from `node_modules` to `assets/third-party/`, with their licenses, each checked against its SHA-256; `npm run build` runs it. |
| `vendor/xlsx-0.20.3.tgz` | SheetJS as its own CDN publishes it (https://cdn.sheetjs.com, not on npm); `package.json` installs it from here. |
| `release.php`, `release-lib.php` | `evcert release`: the release command (see `.github/CONTRIBUTING.md`). |
| `make-pot.sh` | Regenerates `languages/events-certificates.pot`, with the editor's strings from the built scripts. |
| `build-assets.mjs` | Sass and ES to `assets/css` and `assets/js` (see below). |
| `postbuild.mjs` | Run after `npm run build`: makes the PHP that `@wordpress/build` generates pass Plugin Check. |

## Third-party libraries

Not in git: `includes/third-party/` (PHP) and `assets/third-party/` (JS) are made by `bin/install.sh`, or one by one:
`wp --require=bin/deps.php evcert deps` and `node bin/third-party-js.mjs`. The PHP ones are the runtime packages of
`composer.lock`, renamed under `EventsCertificate\Vendor\`; the changes a library needs are patches in `patches/composer/`
(applied by composer-patches in `vendor/`; a stale one stops `composer install`) and `patches/npm/` (applied to the copy by
`bin/third-party-js.mjs`); see `docs/decisions/0107-third-party-libraries-are-patched-to-pass-plugin-check.md`.

To make a patch again after a library update: take the package's line out of `extra.patches`, `composer reinstall <package>`,
`git -C vendor/<package> init -q && git -C vendor/<package> add -A && git -C vendor/<package> commit -qm base`, apply the old patch
(`patch -p1 --merge < patches/composer/<file>`), fix what did not apply, `git -C vendor/<package> diff > patches/composer/<file>`,
`rm -rf vendor/<package>/.git`, put the line back and `composer install`; then `composer phpcs:third-party` and
`bin/plugin-check-zip.sh` must find nothing.
Updating a library is `composer update <package>` (or `npm install --save-exact <package>@<version>` and the version in
`bin/third-party-js.mjs` and `includes/quick-generator.php`), then the commands above and the tests.

## build-assets.mjs

Builds the plugin's own stylesheets and scripts (not the TypeScript of the editor, which wp-build, `build-signer.mjs`
and `build-blocks.mjs` build):

- `assets/scss/<name>.scss` (entries; a folder per entry holds its partials, `@use 'quick-generator/tokens'`) becomes
  `assets/css/<name>.css` (readable, with a source map) and `<name>.min.css`.
- `assets/es/<name>.js` becomes `assets/js/<name>.js` (a readable copy) and `<name>.min.js` (with a map).
- `npm run assets` builds them, `npm start` rebuilds when a source changes, `npm run build` does everything.
- `assets/css` and `assets/js` are generated and not in git; `includes/assets.php` loads the `.min` files, or the
  readable ones with `SCRIPT_DEBUG` and on a "local" environment.
- `assets/pdf.css` is not built: dompdf reads that file by path.


## Tests

`composer test` runs PHPUnit against the WordPress site the plugin is installed in (inside a transaction rolled
back after each test). The plugin behaves differently with CampTix and GatherPress, so the suite also runs in four
scenarios (`docs/decisions/0019-integrations-and-test-scenarios.md`):

```bash
composer test:none          # neither integration
composer test:camptix       # only CampTix
composer test:gatherpress   # only GatherPress
composer test:both          # both
composer test:all           # the four; composer check runs this
EVCERT_INTEGRATIONS=both vendor/bin/phpunit --filter LifecycleTest
```

The plugins `camptix` and `gatherpress` must be installed in the test site; a run aborts if it did not get the
integrations it asked for. `EVCERT_UPDATE_SNAPSHOTS=1 composer test` rewrites the markup snapshots in
`tests/php/snapshots/` (review the diff before committing).

`npm run test:js` runs the Node tests (`tests/js/`): the public generator's drawing of the default design against a
backend that records its calls.
