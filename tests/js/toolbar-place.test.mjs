/**
 * Where the toolbar of an element goes (src/editor/toolbar-place.ts): above it when the page has room, else inside it at the top, always inside
 * the page. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as t from './src/editor/toolbar-place'; window.t = t;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
class DOMRect { constructor( left, top, width, height ) { Object.assign( this, { left, top, width, height, right: left + width, bottom: top + height } ); } }
const sandbox = { window: {}, DOMRect };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const { toolbarTop, toolbarLeft, toolbarAnchor } = sandbox.window.t;

const page = { left: 100, top: 100, right: 1100, bottom: 800 };
const size = { w: 300, h: 50 };

test( 'above the element when the page has room for it', () => {
	assert.equal( toolbarTop( { top: 400, bottom: 460 }, page, size, 12 ), 400 - 12 - 50 );
} );

test( 'inside the element at its top when there is no room above (the element touches the top of the page)', () => {
	assert.equal( toolbarTop( { top: 110, bottom: 460 }, page, size, 12 ), 110 + 12 );
	assert.equal( toolbarTop( { top: 100, bottom: 460 }, page, size, 12 ), 100 + 12 );
} );

test( 'an element that begins above the page has its toolbar inside the page, at the top', () => {
	assert.equal( toolbarTop( { top: -50, bottom: 400 }, page, size, 12 ), 100 + 12 );
	assert.equal( toolbarTop( { top: 20, bottom: 90 }, page, size, 12 ), 100 + 12, 'an element wholly above the page too' );
} );

test( 'an element lower than the page has its toolbar above it, never below the page', () => {
	assert.ok( toolbarTop( { top: 790, bottom: 900 }, page, size, 12 ) + size.h <= page.bottom );
} );

test( 'a toolbar stays inside the page sideways', () => {
	assert.equal( toolbarLeft( { left: 500, right: 600 }, page, size ), 500 );
	assert.equal( toolbarLeft( { left: 20, right: 90 }, page, size ), 100, 'not before the page' );
	assert.equal( toolbarLeft( { left: 1000, right: 1090 }, page, size ), 1100 - 300, 'not past the page' );
} );

test( 'the toolbar of a text being edited stays above it, inside the page (its field is an HTML element inside the SVG, not an SVG element)', () => {
	const rect = ( l, t, r, b ) => ( { left: l, top: t, right: r, bottom: b, width: r - l, height: b - t } );
	const sheet = { getBoundingClientRect: () => rect( 100, 100, 1100, 800 ) };
	const svg = { querySelector: ( selector ) => ( selector === '.evcert-sheet' ? sheet : null ) };
	// An HTML element has no ownerSVGElement: the page is found by going up to the svg.
	const field = { getBoundingClientRect: () => rect( 300, 400, 600, 460 ), closest: ( selector ) => ( selector === 'svg' ? svg : null ) };
	const point = toolbarAnchor( field ).getBoundingClientRect();
	assert.equal( point.top, 400 - 12 - 50 );
	assert.equal( point.left, 300 );
} );
