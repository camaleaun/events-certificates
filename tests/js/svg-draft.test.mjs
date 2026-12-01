/**
 * The draft of a drawing in the SVG dialogs (src/editor/svg-draft.ts): what a new drawing is, what a removed last path gives back,
 * what a pasted SVG replaces, and the ink of the "current color" swatch. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, entryPoints: [ 'src/editor/svg-draft.ts' ], bundle: true, write: false, format: 'iife', globalName: 'draft' } );
const sandbox = {};
vm.runInNewContext( built.outputFiles[ 0 ].text + ';this.draft = draft;', sandbox );
// Objects of the sandbox have its own prototypes: they are compared as the plain data they are.
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const { INFO_ICON, INFO_SIZE, INFO_VIEWBOX, infoSvg } = sandbox.draft;
const emptiedElement = () => sandbox.draft.emptiedElement();
const defaultDrawing = () => plain( sandbox.draft.defaultDrawing() );
const refilled = ( ...args ) => plain( sandbox.draft.refilled( ...args ) );
const taken = ( ...args ) => plain( sandbox.draft.taken( ...args ) );

test( 'a new drawing is the info icon, 24 x 24, shown at 96 x 96, and always a new object', () => {
	assert.deepEqual( defaultDrawing(), { title: '', vw: 24, vh: 24, w: 96, h: 96, paths: [ { d: INFO_ICON } ] } );
	assert.equal( INFO_VIEWBOX, 24 );
	assert.equal( INFO_SIZE, 96 );
	const a = sandbox.draft.defaultDrawing();
	const b = sandbox.draft.defaultDrawing();
	assert.notEqual( a, b );
	assert.notEqual( a.paths, b.paths );
	a.paths[ 0 ].d = 'M0 0Z';
	assert.equal( b.paths[ 0 ].d, INFO_ICON );
} );

test( 'the info icon is one path with no fill-rule, and its code is the example of the SVG code box', () => {
	assert.match( INFO_ICON, /^M[0-9. ]+a/ );
	assert.equal( infoSvg(), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">\n  <path d="${ INFO_ICON }"/>\n</svg>` );
	assert.ok( ! /fill/.test( infoSvg() ) );
} );

test( 'a drawing whose last path is removed goes back to what a new one is, with its title', () => {
	const gone = { title: 'Seal', vw: 600, vh: 200, w: 300, h: 100, paths: [] };
	assert.deepEqual( refilled( gone ), { title: 'Seal', vw: 24, vh: 24, w: 96, h: 96, paths: [ { d: INFO_ICON } ] } );
} );

test( 'an element of a template whose last path is removed gets the icon and keeps its size on the page', () => {
	const gone = { title: 'Seal', vw: 600, vh: 200, w: 210.5, h: 70, paths: [] };
	const back = refilled( { ...gone, vx: -3, vy: 2 }, true );
	assert.equal( back.vx, undefined, 'the origin of the viewBox goes too' );
	assert.equal( back.vy, undefined );
	assert.deepEqual( JSON.parse( JSON.stringify( back ) ), { title: 'Seal', vw: 24, vh: 24, w: 210.5, h: 70, paths: [ { d: INFO_ICON } ] } );
} );

test( 'a pasted SVG replaces a drawing as it is, and an element keeps its title; the size is the one the code says, or none (the viewBox decides)', () => {
	const pasted = { title: 'file', vw: 100, vh: 50, w: 400, h: 200, paths: [ { d: 'M0 0L1 1Z' } ] };
	const base = { title: 'Seal', vw: 24, vh: 24, w: 96, h: 96, paths: [ { d: INFO_ICON } ] };
	assert.deepEqual( taken( pasted, base ), pasted );
	// An element of a template keeps its title; the length each side said (with its unit) is its size on that side, also when it is the viewBox itself; the points of a stored drawing are not its size ...
	const said = { ...pasted, width: '30mm', height: '100%' };
	assert.deepEqual( taken( said, base, true ), { title: 'Seal', vw: 100, vh: 50, width: '30mm', height: '100%', paths: [ { d: 'M0 0L1 1Z' } ] } );
	// ... and a code that says none leaves each side empty, so the viewBox decides (its size is the placeholder).
	const bare = { title: 'file', vw: 842, vh: 842, paths: [ { d: 'M0 0L1 1Z' } ] };
	assert.deepEqual( taken( bare, base, true ), { title: 'Seal', vw: 842, vh: 842, paths: [ { d: 'M0 0L1 1Z' } ] } );
	assert.deepEqual( taken( { ...bare, w: 117, h: 57 }, base, true ).w, undefined );
} );

test( 'the patch of an element whose last path is removed is the icon on a 24 x 24 viewBox, and nothing of its place', () => {
	const patch = emptiedElement();
	assert.deepEqual( Object.keys( patch ).sort(), [ 'paths', 'vh', 'vw', 'vx', 'vy' ], 'with the origin of the viewBox cleared' );
	assert.equal( patch.vw, 24 );
	assert.equal( patch.vh, 24 );
	assert.deepEqual( plain( patch.paths ), [ { d: INFO_ICON } ] );
	// As the editor merges a patch into the element: its size, place, title and color stay.
	const el = { id: 's', type: 'svg', title: 'Seal', x: 10, y: 20, w: 210.5, h: 70, vw: 600, vh: 200, color: '$accent', paths: [] };
	const merged = { ...el, ...patch };
	assert.deepEqual( [ merged.x, merged.y, merged.w, merged.h, merged.title, merged.color ], [ 10, 20, 210.5, 70, 'Seal', '$accent' ] );
	// A new object each time.
	const a = emptiedElement();
	a.paths[ 0 ].d = 'M0 0Z';
	assert.equal( emptiedElement().paths[ 0 ].d, INFO_ICON );
} );
