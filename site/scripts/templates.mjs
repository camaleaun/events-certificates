#!/usr/bin/env node
// The pictures, PDFs and visual check of the templates offered to download (site/public/templates/certificate.<name>.html).
//
//   node scripts/templates.mjs                 make the PDF and the pictures (PNG, JPG, WebP, AVIF) of each template and record what they were made from
//   node scripts/templates.mjs --check         only check: the pictures are of the files as they are now, and the two ways an agent makes a template draw the same (diff 0.00%)
//   node scripts/templates.mjs --path=<site>   the WordPress site to draw on (default: the development site, ~/Studio/wp-events-certificate)
//
// How each template is drawn: as an agent does, through the abilities (bin/gallery-render.php): A, the file imported with `import-template`; B, the markup read back and
// written with `create-template`. The PDFs are made into pictures with pdftoppm, and A and B are compared pixel by pixel: the diff must be 0.00%.
// Run bin/gallery.php first when the Export changed (it writes the .html files).
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { diff, raster } from './lib/pixels.mjs';

const root = resolve( import.meta.dirname, '../..' );
const publicDir = resolve( root, 'site/public/templates' );
const recordFile = resolve( root, 'site/templates-captured.json' );
const args = process.argv.slice( 2 );
const checkOnly = args.includes( '--check' );
const sitePath = args.find( ( a ) => a.startsWith( '--path=' ) )?.slice( 7 ) ?? join( homedir(), 'Studio/wp-events-certificate' );
const names = readdirSync( publicDir ).filter( ( f ) => /^certificate\..+\.html$/.test( f ) ).map( ( f ) => f.replace( /\.html$/, '' ) );
const record = ( () => { try { return JSON.parse( readFileSync( recordFile, 'utf8' ) ); } catch { return {}; } } )();
const sha = ( file ) => createHash( 'sha256' ).update( readFileSync( file ) ).digest( 'hex' );

let failed = 0;
const tmp = mkdtempSync( join( tmpdir(), 'evcert-gallery-' ) );
for ( const name of names ) {
	const html = join( publicDir, `${ name }.html` );
	const hash = sha( html );
	const stale = record[ name ]?.html !== hash;
	if ( checkOnly && stale ) {
		console.log( `${ name }: the pictures are not of this file (node scripts/templates.mjs)` );
		failed++;
		continue;
	}
	const pdfA = join( tmp, `${ name }.a.pdf` );
	const pdfB = join( tmp, `${ name }.b.pdf` );
	execFileSync( 'studio', [ 'wp', `--path=${ sitePath }`, 'eval-file', resolve( root, 'bin/gallery-render.php' ), html, pdfA, pdfB ], { stdio: [ 'ignore', 'ignore', 'inherit' ] } );
	const a = await raster( pdfA, tmp, `${ name }.a` );
	const b = await raster( pdfB, tmp, `${ name }.b` );
	const percent = diff( a, b );
	console.log( `${ name }: file vs the markup read back and written again, diff ${ percent.toFixed( 2 ) }%  (${ a.info.width }x${ a.info.height })` );
	if ( percent !== 0 ) {
		failed++;
	}
	if ( ! checkOnly ) {
		writeFileSync( join( publicDir, `${ name }.pdf` ), readFileSync( pdfA ) );
		writeFileSync( join( publicDir, `${ name }.png` ), await sharp( a.png ).png( { compressionLevel: 9 } ).toBuffer() );
		writeFileSync( join( publicDir, `${ name }.jpg` ), await sharp( a.png ).flatten( { background: '#ffffff' } ).jpeg( { quality: 88, mozjpeg: true } ).toBuffer() );
		writeFileSync( join( publicDir, `${ name }.webp` ), await sharp( a.png ).webp( { quality: 88 } ).toBuffer() );
		writeFileSync( join( publicDir, `${ name }.avif` ), await sharp( a.png ).avif( { quality: 70 } ).toBuffer() );
		record[ name ] = { html: hash, width: a.info.width, height: a.info.height };
	}
}
rmSync( tmp, { recursive: true, force: true } );
if ( ! checkOnly ) {
	mkdirSync( publicDir, { recursive: true } );
	writeFileSync( recordFile, `${ JSON.stringify( record, null, '\t' ) }\n` );
}
process.exit( failed ? 1 : 0 );
