/**
 * The pictures and PDFs of the templates offered to download are of the files as they are now (site/public/templates, made by `node scripts/templates.mjs` in site/ after bin/gallery.php): each file has its
 * PDF and its four pictures, and the record of what they were made from says the file has not changed since. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const dir = path.join( root, 'site/public/templates' );
const recordFile = path.join( root, 'site/templates-captured.json' );

test( 'every template file has its PDF and pictures, made from the file as it is now', () => {
	if ( ! existsSync( dir ) ) {
		return; // the site is not in this package.
	}
	const record = JSON.parse( readFileSync( recordFile, 'utf8' ) );
	const names = readdirSync( dir ).filter( ( f ) => /^certificate\..+\.html$/.test( f ) ).map( ( f ) => f.replace( /\.html$/, '' ) );
	assert.ok( names.length >= 4, 'Basic, Meetup WordPress, WordCamp Brasil 2026 and WordPress Campus Connect' );
	for ( const name of names ) {
		const hash = createHash( 'sha256' ).update( readFileSync( path.join( dir, `${ name }.html` ) ) ).digest( 'hex' );
		assert.equal( record[ name ]?.html, hash, `${ name }: the pictures are not of this file: run node scripts/templates.mjs in site/` );
		for ( const ext of [ 'pdf', 'png', 'jpg', 'webp', 'avif' ] ) {
			assert.ok( existsSync( path.join( dir, `${ name }.${ ext }` ) ), `${ name }.${ ext } is missing` );
		}
	}
} );

test( 'the page of the downloads names every template and its formats', () => {
	const page = readFileSync( path.join( root, 'site/src/content/docs/guides/template-downloads.md' ), 'utf8' );
	for ( const name of readdirSync( dir ).filter( ( f ) => /\.html$/.test( f ) ).map( ( f ) => f.replace( /\.html$/, '' ) ) ) {
		for ( const ext of [ 'html', 'pdf', 'png', 'jpg', 'webp', 'avif' ] ) {
			assert.ok( page.includes( `${ name }.${ ext }` ), `${ name }.${ ext } is not linked in guides/template-downloads.md` );
		}
	}
} );
