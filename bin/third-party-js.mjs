#!/usr/bin/env node
/**
 * Copies the third-party scripts of the generator (jsPDF, JSZip, SheetJS) from node_modules to
 * assets/third-party/, with their licenses. The folder is not in git: it is made here, from the exact
 * versions package.json pins, each file checked against its SHA-256 (docs/decisions/0032). `npm run build` runs it.
 * SheetJS is published on its own CDN, not npm: its tarball is kept in bin/vendor (from https://cdn.sheetjs.com).
 *
 * The changes to a library are in patches/npm/<name>@<version>.json ([ { file, replace, with, why } ]), applied to the copy (never
 * to node_modules, whose files keep the checksum of the published ones): today jsPDF's code that loads pdfobject from a CDN is
 * blanked, as the plugin loads nothing from a CDN. A library whose version is not the pinned one, a patch whose text is not there
 * exactly once, a patch without a why, or a patch file for a library or version the plugin does not ship, stops the build.
 *
 * Usage: node bin/third-party-js.mjs
 */

import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname( fileURLToPath( import.meta.url ) );

/** The libraries: the file to ship, its license, and what to change in it. */
export const LIBS = [
	{
		name: 'jspdf',
		version: '4.2.1',
		file: 'dist/jspdf.umd.min.js',
		sha256: 'e6551fcdc32f09d6853b2c5126d18d01d9447e0da618a41a11ebeee0f6c20d54',
		out: 'jspdf.umd.min.js',
		license: 'LICENSE',
		licenseOut: 'jsPDF-LICENSE.txt',
	},
	{
		name: 'jszip',
		version: '3.10.1',
		file: 'dist/jszip.min.js',
		sha256: 'acc7e41455a80765b5fd9c7ee1b8078a6d160bbbca455aeae854de65c947d59e',
		out: 'jszip.min.js',
		license: 'LICENSE.markdown',
		licenseOut: 'JSZip-LICENSE.txt',
	},
	{
		name: 'xlsx',
		version: '0.20.3',
		file: 'dist/xlsx.full.min.js',
		sha256: 'cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41',
		out: 'xlsx.full.min.js',
		license: 'LICENSE',
		licenseOut: 'SheetJS-LICENSE.txt',
	},
];

/**
 * Copies the libraries.
 *
 * @param {Object} options Options.
 * @param {string} options.root Plugin folder (where node_modules is).
 * @param {string} options.out  Folder to fill (emptied first).
 * @param {Array}  options.libs Libraries (LIBS).
 * @return {string[]} The files written.
 */
/**
 * The patches of patches/npm, by library name: the entries of <name>@<version>.json.
 *
 * @param {string} dir  Folder of the patches.
 * @param {Array}  libs Libraries (LIBS).
 * @return {Object} Name => entries.
 */
export function readPatches( dir, libs = LIBS ) {
	const patches = {};
	if ( ! existsSync( dir ) ) {
		return patches;
	}
	for ( const file of readdirSync( dir ).filter( ( f ) => f.endsWith( '.json' ) ) ) {
		const [ name, version ] = file.slice( 0, -5 ).split( '@' );
		const lib = libs.find( ( l ) => l.name === name );
		if ( ! lib || lib.version !== version ) {
			throw new Error( `patches/npm/${ file }: the plugin ships no ${ name } ${ version } (${ lib ? lib.version : 'not shipped' }); update or remove the patch.` );
		}
		const entries = JSON.parse( readFileSync( join( dir, file ), 'utf8' ) );
		for ( const entry of entries ) {
			if ( ! entry.why ) {
				throw new Error( `patches/npm/${ file }: every change says why.` );
			}
		}
		patches[ name ] = entries;
	}
	return patches;
}

export function copyThirdParty( { root, out, libs = LIBS, patchesDir = join( root, 'patches/npm' ) } ) {
	const patches = readPatches( patchesDir, libs );
	rmSync( out, { recursive: true, force: true } );
	mkdirSync( out, { recursive: true } );
	const written = [];
	for ( const lib of libs ) {
		const folder = join( root, 'node_modules', lib.name );
		if ( ! existsSync( folder ) ) {
			throw new Error( `${ lib.name } is not installed: run npm ci.` );
		}
		const installed = JSON.parse( readFileSync( join( folder, 'package.json' ), 'utf8' ) ).version;
		if ( installed !== lib.version ) {
			throw new Error( `${ lib.name } is ${ installed }, the plugin ships ${ lib.version }: change both together (bin/third-party-js.mjs, package.json, includes/quick-generator.php).` );
		}
		const bytes = readFileSync( join( folder, lib.file ) );
		if ( createHash( 'sha256' ).update( bytes ).digest( 'hex' ) !== lib.sha256 ) {
			throw new Error( `${ lib.name }: ${ lib.file } is not the file whose checksum the plugin pins (bin/third-party-js.mjs).` );
		}
		let code = bytes.toString( 'utf8' );
		for ( const entry of ( patches[ lib.name ] || [] ).filter( ( e ) => e.file === lib.file ) ) {
			if ( code.split( entry.replace ).length !== 2 ) {
				throw new Error( `${ lib.name }: the text to change is not there exactly once (${ entry.replace.slice( 0, 60 ) }…).` );
			}
			code = code.replace( entry.replace, () => entry.with );
		}
		writeFileSync( join( out, lib.out ), code );
		copyFileSync( join( folder, lib.license ), join( out, lib.licenseOut ) );
		written.push( lib.out, lib.licenseOut );
	}

	return written;
}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	const root = join( here, '..' );
	const files = copyThirdParty( { root, out: join( root, 'assets/third-party' ) } );
	console.log( `third-party-js: ${ files.length } files in assets/third-party.` );
}

