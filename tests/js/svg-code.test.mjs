/**
 * SVG as text in the media modal's Edit SVG tab, and what the clipboard toast offers (src/media-chooser/svg-code.ts).
 * Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( {
	absWorkingDir: root,
	stdin: { contents: "import * as m from './src/media-chooser/svg-code'; window.code = m;", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	write: false,
	plugins: [
		{
			name: 'stub-i18n',
			setup( build ) {
				build.onResolve( { filter: /^@wordpress\/i18n$/ }, () => ( { path: 'i18n', namespace: 'stub' } ) );
				build.onLoad( { filter: /.*/, namespace: 'stub' }, () => ( { contents: 'export const __ = ( s ) => s; export const _n = ( one, many, n ) => ( n === 1 ? one : many ); export const sprintf = ( s, ...a ) => a.reduce( ( t, v ) => t.replace( /%d|%s/, v ), s );', loader: 'js' } ) );
			},
		},
	],
} );
// There is no DOMParser here: what is checked is what is decided before the parser runs. Parsing real SVG is checked in the browser.
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const m = sandbox.window.code;

test( 'the example is a clean SVG of one path', () => {
	assert.match( m.SVG_EXAMPLE, /^<svg[\s>]/ );
	assert.equal( ( m.SVG_EXAMPLE.match( /<path/g ) || [] ).length, 1 );
	assert.ok( ! /<script|on[a-z]+=/i.test( m.SVG_EXAMPLE ) );
	assert.ok( ! /fill/i.test( m.SVG_EXAMPLE ), 'no fill or fill-rule' );
} );

test( 'the XML prolog and the comments are dropped', () => {
	assert.equal( m.bareSvg( '<?xml version="1.0"?>\n<!-- made by x -->\n<svg></svg>\n' ), '<svg></svg>' );
} );

test( 'a text that is not a usable SVG says why, before any parsing', () => {
	assert.deepEqual( JSON.parse( JSON.stringify( m.parseSvgText( '   ' ) ) ), { problem: 'empty' } );
	assert.deepEqual( JSON.parse( JSON.stringify( m.parseSvgText( 'hello' ) ) ), { problem: 'not-svg' } );
	assert.deepEqual( JSON.parse( JSON.stringify( m.parseSvgText( '<svg><script>x()</script></svg>' ) ) ), { problem: 'forbidden' } );
	assert.deepEqual( JSON.parse( JSON.stringify( m.parseSvgText( '<svg onload="x()"></svg>' ) ) ), { problem: 'forbidden' } );
	assert.deepEqual( JSON.parse( JSON.stringify( m.parseSvgText( '<!DOCTYPE svg><svg></svg>' ) ) ), { problem: 'not-svg' }, 'the DOCTYPE is not the start of an <svg>' );
	assert.deepEqual( JSON.parse( JSON.stringify( m.parseSvgText( '<svg>' + 'a'.repeat( 600000 ) + '</svg>' ) ) ), { problem: 'too-big' } );
	for ( const problem of [ 'not-svg', 'forbidden', 'too-big', 'no-paths' ] ) {
		assert.notEqual( m.problemText( problem ), '' );
	}
	assert.equal( m.problemText( 'empty' ), '' );
} );

test( 'the clipboard offers new SVG code once: not what is not SVG, not what was used or dismissed', () => {
	assert.equal( m.offerFor( null, '' ), null, 'the clipboard could not be read' );
	assert.equal( m.offerFor( '', '' ), null );
	assert.equal( m.offerFor( 'just text', '' ), null );
	assert.equal( m.offerFor( '<svg><script>x()</script></svg>', '' ), null );
} );

test( 'a drawing that lost paths says how many, in the singular and the plural', () => {
	assert.equal( m.skippedText( 1 ), '1 path was left out: it is too long, or not made of path commands.' );
	assert.equal( m.skippedText( 3 ), '3 paths were left out: they are too long, or not made of path commands.' );
} );

test( 'what an SVG has that is not read: strokes (not drawn yet) and shapes or text (only <path d> is read)', () => {
	const plain = '<svg viewBox="0 0 10 10"><path d="M0 0L10 10Z" fill="#112233"/></svg>';
	assert.deepEqual( JSON.parse( JSON.stringify( m.svgNotes( plain ) ) ), { stroke: false, shapes: 0 } );
	assert.deepEqual( JSON.parse( JSON.stringify( m.svgNotes( '<svg><path d="M0 0L9 9" stroke="#000" fill="none"/></svg>' ) ) ), { stroke: true, shapes: 0 } );
	assert.equal( m.svgNotes( '<svg><path d="M0 0" stroke="none"/></svg>' ).stroke, false, 'stroke="none" is no stroke' );
	assert.deepEqual( JSON.parse( JSON.stringify( m.svgNotes( '<svg><circle r="4"/><rect width="2" height="2"/><text>x</text><path d="M0 0Z"/></svg>' ) ) ), { stroke: false, shapes: 3 } );
	// A path whose name only ends like a shape is not one.
	assert.equal( m.svgNotes( '<svg><path id="rect" d="M0 0Z"/></svg>' ).shapes, 0 );
} );

test( 'the messages say that strokes are not drawn yet and that only path elements with a d attribute are read', () => {
	assert.match( m.problemText( 'no-paths' ), /<path d="…">/ );
	assert.match( m.problemText( 'no-paths' ), /stroke/i );
	assert.equal( m.notesText( { stroke: false, shapes: 0 } ), '' );
	assert.match( m.notesText( { stroke: true, shapes: 0 } ), /stroke/i );
	assert.match( m.notesText( { stroke: false, shapes: 2 } ), /shapes|text/i );
	assert.match( m.notesText( { stroke: true, shapes: 2 } ), /stroke/i );
	assert.match( m.notesText( { stroke: true, shapes: 2 } ), /shapes|text/i );
} );
