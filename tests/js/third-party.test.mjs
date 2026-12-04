import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, existsSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import vm from 'node:vm';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LIBS, copyThirdParty } from '../../bin/third-party-js.mjs';

const root = join( dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const out = () => join( mkdtempSync( join( tmpdir(), 'evcert-third-party-' ) ), 'assets-third-party' );

test( 'every library is copied with its license', () => {
	const dir = out();
	const files = copyThirdParty( { root, out: dir } );
	assert.equal( files.length, LIBS.length * 2 );
	for ( const lib of LIBS ) {
		assert.ok( existsSync( join( dir, lib.out ) ), lib.out );
		assert.match( readFileSync( join( dir, lib.licenseOut ), 'utf8' ), /\S/, lib.licenseOut );
	}
} );

test( 'jsPDF loads nothing from a CDN, and the others are as published', () => {
	const dir = out();
	copyThirdParty( { root, out: dir } );
	assert.ok( ! readFileSync( join( dir, 'jspdf.umd.min.js' ), 'utf8' ).includes( 'cdnjs.cloudflare.com' ), 'the pdfobject CDN address is blanked' );
	for ( const [ lib, file ] of [ [ 'jszip', 'dist/jszip.min.js' ], [ 'xlsx', 'dist/xlsx.full.min.js' ] ] ) {
		assert.equal( readFileSync( join( dir, `${ lib === 'xlsx' ? 'xlsx.full' : lib }.min.js` ), 'utf8' ), readFileSync( join( root, 'node_modules', lib, file ), 'utf8' ), `${ lib } is untouched` );
	}
} );

test( 'a library that is not the pinned version stops the build', () => {
	const libs = LIBS.map( ( lib ) => ( { ...lib, version: '9.9.9' } ) );
	assert.throws( () => copyThirdParty( { root, out: out(), libs, patchesDir: patchesDir( {} ) } ), /ships 9\.9\.9/ );
} );

/** A patches/npm folder of a test, with these files. */
function patchesDir( files ) {
	const dir = mkdtempSync( join( tmpdir(), 'evcert-npm-patches-' ) );
	for ( const [ name, entries ] of Object.entries( files ) ) {
		writeFileSync( join( dir, name ), JSON.stringify( entries ) );
	}
	return dir;
}

test( 'a change that no longer applies stops the build', () => {
	const dir = patchesDir( { 'jspdf@4.2.1.json': [ { file: 'dist/jspdf.umd.min.js', replace: 'this text is not in the library', with: '', why: 'a test' } ] } );
	assert.throws( () => copyThirdParty( { root, out: out(), patchesDir: dir } ), /exactly once/ );
} );

test( 'a patch for a version the plugin does not ship stops the build', () => {
	const dir = patchesDir( { 'jspdf@9.9.9.json': [ { file: 'dist/jspdf.umd.min.js', replace: 'x', with: '', why: 'a test' } ] } );
	assert.throws( () => copyThirdParty( { root, out: out(), patchesDir: dir } ), /9\.9\.9/ );
} );

test( 'a patch says why', () => {
	const dir = patchesDir( { 'jspdf@4.2.1.json': [ { file: 'dist/jspdf.umd.min.js', replace: 'cdnjs.cloudflare.com/ajax/libs/pdfobject/2.1.1/pdfobject.min.js', with: '' } ] } );
	assert.throws( () => copyThirdParty( { root, out: out(), patchesDir: dir } ), /why/ );
} );

test( 'the plugin\'s patches are in patches/npm, one file per library and version', () => {
	const entries = JSON.parse( readFileSync( join( root, 'patches/npm/jspdf@4.2.1.json' ), 'utf8' ) );
	assert.ok( entries.every( ( entry ) => entry.file && typeof entry.replace === 'string' && typeof entry.with === 'string' && entry.why ) );
	assert.ok( LIBS.every( ( lib ) => ! ( 'patches' in lib ) ), 'No patch is written in bin/third-party-js.mjs any more.' );
} );

test( 'the versions agree with the ones the plugin registers and package.json pins', () => {
	const php = readFileSync( join( root, 'includes/quick-generator.php' ), 'utf8' );
	const pkg = JSON.parse( readFileSync( join( root, 'package.json' ), 'utf8' ) );
	const registered = { jspdf: 'evcert-jspdf', jszip: 'evcert-jszip', xlsx: 'evcert-xlsx' };
	for ( const lib of LIBS ) {
		const found = php.match( new RegExp( `wp_register_script\\( '${ registered[ lib.name ] }', [^;]*?, '([0-9.]+)', true \\)` ) );
		assert.ok( found, `${ lib.name } is registered` );
		assert.equal( found[ 1 ], lib.version, `${ lib.name }: version registered in PHP` );
		// SheetJS publishes on its own CDN, not npm: its tarball is kept in bin/vendor (npm does not fetch by address here).
		const pinned = lib.name === 'xlsx' ? `file:bin/vendor/xlsx-${ lib.version }.tgz` : lib.version;
		assert.equal( pkg.devDependencies[ lib.name ], pinned, `${ lib.name }: pinned in package.json` );
	}
} );

test( 'a file whose checksum is not the pinned one stops the build', () => {
	const libs = LIBS.map( ( lib ) => ( { ...lib, sha256: '0'.repeat( 64 ) } ) );
	assert.throws( () => copyThirdParty( { root, out: out(), libs } ), /checksum/ );
} );

test( 'the SheetJS tarball is the one its CDN publishes', () => {
	const tgz = readFileSync( join( root, 'bin/vendor/xlsx-0.20.3.tgz' ) );
	assert.equal( createHash( 'sha256' ).update( tgz ).digest( 'hex' ), '8dc73fc3b00203e72d176e85b50938627c7b086e607c682e8d3c22c02bb99fe8' );
} );

test( 'the shipped jsPDF makes a PDF the way the generator does', () => {
	const dir = out();
	copyThirdParty( { root, out: dir } );
	const sandbox = { navigator: { userAgent: 'node' }, console, atob: ( b ) => Buffer.from( b, 'base64' ).toString( 'binary' ), btoa: ( s ) => Buffer.from( s, 'binary' ).toString( 'base64' ), TextEncoder, TextDecoder, Uint8Array, ArrayBuffer, setTimeout, clearTimeout };
	sandbox.globalThis = sandbox;
	sandbox.window = sandbox;
	sandbox.self = sandbox;
	vm.createContext( sandbox );
	vm.runInContext( readFileSync( join( dir, 'jspdf.umd.min.js' ), 'utf8' ), sandbox );
	const { jsPDF } = sandbox.jspdf;
	const doc = new jsPDF( { orientation: 'landscape', unit: 'mm', format: [ 297, 210 ], compress: true } );
	doc.setGState( new doc.GState( { opacity: 0.5, 'stroke-opacity': 0.5 } ) );
	doc.setFillColor( '#112233' );
	doc.rect( 10, 10, 50, 20, 'F' );
	doc.setDrawColor( '#000000' );
	doc.setLineWidth( 0.5 );
	doc.line( 10, 40, 100, 40 );
	doc.setFont( 'helvetica', 'normal' );
	doc.setFontSize( 24 );
	doc.setTextColor( '#000000' );
	doc.text( 'Alex Example', 20, 60, { angle: 10, charSpace: 0.2, baseline: 'alphabetic' } );
	assert.ok( doc.getTextWidth( 'Alex Example' ) > 0 );
	doc.addImage( 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'PNG', 10, 80, 5, 5, 'dot', 'FAST' );
	doc.addPage( [ 297, 210 ], 'landscape' );
	const pdf = Buffer.from( doc.output( 'arraybuffer' ) ).toString( 'latin1' );
	assert.ok( pdf.startsWith( '%PDF-' ) );
	assert.equal( doc.getNumberOfPages(), 2 );
} );

test( 'the shipped SheetJS reads a sheet the way the generator does', () => {
	const dir = out();
	copyThirdParty( { root, out: dir } );
	const sandbox = { console, Uint8Array, ArrayBuffer, TextEncoder, TextDecoder, Date, Math };
	sandbox.self = sandbox;
	sandbox.globalThis = sandbox;
	vm.createContext( sandbox );
	vm.runInContext( readFileSync( join( dir, 'xlsx.full.min.js' ), 'utf8' ), sandbox );
	const XLSX = sandbox.XLSX;
	const csv = new TextEncoder().encode( 'Name,Email\nJoão Silva,a@example.org\n' );
	const book = XLSX.read( csv, { type: 'array', codepage: 65001 } );
	const rows = XLSX.utils.sheet_to_json( book.Sheets[ book.SheetNames[ 0 ] ], { header: 1, defval: '', raw: false } );
	assert.deepEqual( JSON.parse( JSON.stringify( rows ) ), [ [ 'Name', 'Email' ], [ 'João Silva', 'a@example.org' ] ] );
} );
