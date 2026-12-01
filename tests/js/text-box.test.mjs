/**
 * The height of a text: Auto (as tall as its lines), Fixed or Fill, and what the handles of the canvas do to each (src/editor/text-box.ts, docs/decisions/0062). Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as box from './src/editor/text-box'; window.box = box;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const b = sandbox.window.box;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const page = { w: 100, h: 100, safe: 0 };
const layout = ( v ) => ( { h: { mode: 'start', start: '0px', size: '50px' }, v, ref: 'page' } );

test( 'a text is Auto when it says no height, Fixed when it says one, Fill when it is 100%', () => {
	assert.equal( b.heightMode( { type: 'text' } ), 'auto' );
	assert.equal( b.heightMode( { type: 'text', h: 20 } ), 'fixed' );
	assert.equal( b.heightMode( { type: 'text', layout: layout( { mode: 'center' } ) } ), 'auto' );
	assert.equal( b.heightMode( { type: 'text', layout: layout( { mode: 'start', start: '0px', size: '20px' } ) } ), 'fixed' );
	assert.equal( b.heightMode( { type: 'text', layout: layout( { mode: 'start', start: '0px', size: '100%' } ) } ), 'fill' );
} );

test( 'choosing a height mode writes what the mode is: no height for Auto, the height it has for Fixed, 100% for Fill', () => {
	const box = { x: 1, y: 2, w: 50, h: 16.8 };
	// A text with no layout.
	assert.deepEqual( plain( b.heightPatch( { type: 'text', x: 1, y: 2, w: 50, h: 30 }, box, page, 'auto' ) ), {}, 'h is taken off' );
	assert.equal( b.heightPatch( { type: 'text', x: 1, y: 2, w: 50, h: 30 }, box, page, 'auto' ).h, undefined );
	assert.equal( b.heightPatch( { type: 'text', x: 1, y: 2, w: 50 }, box, page, 'fixed' ).h, 16.8, 'fixed at the height it has' );
	const filled = b.heightPatch( { type: 'text', x: 1, y: 2, w: 50, h: 30 }, { ...box, h: 30 }, page, 'fill' );
	assert.equal( filled.layout.v.size, '100%', 'fill needs a layout: it is made' );
	// A text with a layout.
	const auto = { type: 'text', layout: layout( { mode: 'start', start: '10px', size: '30px' } ) };
	const toAuto = b.heightPatch( auto, { x: 0, y: 10, w: 50, h: 30 }, page, 'auto' );
	assert.equal( toAuto.layout.v.size, undefined, 'no size on the vertical axis' );
	assert.equal( toAuto.layout.v.mode, 'start' );
	assert.equal( toAuto.layout.v.start, '10px', 'where it is stays' );
	const toFixed = b.heightPatch( { type: 'text', layout: layout( { mode: 'center' } ) }, { x: 0, y: 41.6, w: 50, h: 16.8 }, page, 'fixed' );
	assert.equal( toFixed.layout.v.size, '16.8px' );
	assert.equal( toFixed.layout.v.mode, 'center' );
	const toFill = b.heightPatch( auto, { x: 0, y: 10, w: 50, h: 30 }, page, 'fill' );
	assert.equal( toFill.layout.v.size, '100%' );
	assert.equal( toFill.layout.v.start, '0px' );
	const back = b.heightPatch( { type: 'text', layout: toFill.layout }, { x: 0, y: 0, w: 50, h: 100 }, page, 'auto' );
	assert.equal( back.layout.v.mode, 'start', 'from fill to Auto: anchored to the start again' );
	assert.equal( back.layout.v.size, undefined );
} );

test( 'on the canvas the handles of an Auto text change its width only; the ones above and below make it Fixed', () => {
	const origin = { x: 10, y: 10, w: 50, h: 16.8 };
	const pull = ( handle, next ) => plain( b.textResize( handle, origin, next, 'auto' ) );
	assert.deepEqual( pull( 'e', { x: 10, y: 10, w: 80, h: 16.8 } ), { box: { x: 10, y: 10, w: 80, h: 16.8 }, mode: 'auto' } );
	assert.deepEqual( pull( 'se', { x: 10, y: 10, w: 80, h: 40 } ), { box: { x: 10, y: 10, w: 80, h: 16.8 }, mode: 'auto' }, 'a corner: the width only' );
	assert.deepEqual( pull( 'nw', { x: -10, y: -20, w: 70, h: 46.8 } ), { box: { x: -10, y: 10, w: 70, h: 16.8 }, mode: 'auto' } );
	assert.deepEqual( pull( 's', { x: 10, y: 10, w: 50, h: 40 } ), { box: { x: 10, y: 10, w: 50, h: 40 }, mode: 'fixed' } );
	assert.deepEqual( pull( 'n', { x: 10, y: -10, w: 50, h: 36.8 } ), { box: { x: 10, y: -10, w: 50, h: 36.8 }, mode: 'fixed' } );
	// A Fixed text, and one that fills, move as before.
	assert.deepEqual( plain( b.textResize( 'se', origin, { x: 10, y: 10, w: 80, h: 40 }, 'fixed' ) ), { box: { x: 10, y: 10, w: 80, h: 40 }, mode: 'fixed' } );
	assert.equal( b.textResize( 'e', origin, { x: 10, y: 10, w: 80, h: 16.8 }, 'fill' ).mode, 'fill' );
} );

test( 'the content position of a text (the 3 x 3 matrix) is only for a text with a height', () => {
	assert.equal( b.hasContentPosition( { type: 'text' } ), false, 'Auto has no room' );
	assert.equal( b.hasContentPosition( { type: 'text', h: 20 } ), true );
	assert.equal( b.hasContentPosition( { type: 'text', layout: layout( { mode: 'start', start: '0px', size: '100%' } ) } ), true, 'Fill has a height too' );
	assert.equal( b.hasContentPosition( { type: 'rect', h: 20 } ), false );
} );

test( 'the matrix value is "row column": the vertical position and the alignment (the host\'s when none)', () => {
	assert.equal( b.contentPosition( { type: 'text', h: 20 }, 'left' ), 'top left' );
	assert.equal( b.contentPosition( { type: 'text', h: 20 }, 'center' ), 'top center' );
	assert.equal( b.contentPosition( { type: 'text', h: 20, align: 'right', verticalAlign: 'bottom' }, 'left' ), 'bottom right' );
	assert.equal( b.contentPosition( { type: 'text', h: 20, verticalAlign: 'center' }, 'left' ), 'center left' );
} );

test( 'a cell of the matrix writes the alignment of its column (even the host\'s: it was chosen) and the vertical position (top is not written)', () => {
	const patch = ( value, fallback ) => b.contentPatch( value, fallback );
	const raw = patch( 'bottom right', 'left' );
	assert.equal( raw.align, 'right' );
	assert.equal( raw.verticalAlign, 'bottom' );
	const top = patch( 'top left', 'left' );
	assert.equal( top.align, 'left', 'left chosen, and the host\'s is left: it is said all the same' );
	assert.equal( patch( 'top center', 'left' ).align, 'center' );
	assert.equal( patch( 'center center', 'center' ).align, 'center', 'a center chosen where the host is center is written: the alignment control shows it' );
	assert.ok( 'verticalAlign' in top && top.verticalAlign === undefined, 'top is the default' );
	assert.equal( patch( 'center center', 'left' ).verticalAlign, 'center' );
	assert.equal( patch( 'center center', 'left' ).align, 'center' );
} );
