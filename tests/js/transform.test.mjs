/**
 * "Transform to" of the element toolbar (src/editor/transform.ts): the pairs that exist, what is kept and what is given up. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( {
	absWorkingDir: root,
	stdin: { contents: "import * as tr from './src/editor/transform'; window.tr = tr;", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	write: false,
	plugins: [
		{
			name: 'stub-i18n',
			setup( build ) {
				build.onResolve( { filter: /^@wordpress\/i18n$/ }, () => ( { path: 'i18n', namespace: 'stub' } ) );
				build.onLoad( { filter: /.*/, namespace: 'stub' }, () => ( { contents: 'export const __ = ( s ) => s; export const _x = ( s ) => s; export const _n = ( s ) => s; export const sprintf = ( s, ...a ) => a.reduce( ( t, v ) => t.replace( "%s", v ), s );', loader: 'js' } ) );
			},
		},
	],
} );
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const t = sandbox.window.tr;

test( 'only four kinds of element have a transform, in pairs', () => {
	assert.deepEqual( plain( t.transformsOf( { type: 'svg' } ) ), [ 'signature' ] );
	assert.deepEqual( plain( t.transformsOf( { type: 'signature' } ) ), [ 'svg' ] );
	assert.deepEqual( plain( t.transformsOf( { type: 'text' } ) ), [ 'date-of-emission' ] );
	assert.deepEqual( plain( t.transformsOf( { type: 'text', slot: 'date-of-emission' } ) ), [ 'text' ] );
	assert.deepEqual( plain( t.transformsOf( { type: 'rect' } ) ), [] );
	assert.equal( t.transformPatch( { type: 'rect' }, 'svg' ), null );
	assert.equal( t.transformPatch( { type: 'svg' }, 'text' ), null );
} );

test( 'an SVG becomes a signature: the drawing and the viewBox go, the name follows when it is the stock one', () => {
	const raw = t.transformPatch( { type: 'svg', name: 'SVG' }, 'signature' );
	assert.equal( raw.type, 'signature' );
	assert.equal( raw.name, 'Signature' );
	// The keys are there, set to undefined: a patch merged into the element removes them.
	assert.ok( [ 'paths', 'vx', 'vy', 'vw', 'vh' ].every( ( key ) => key in raw && raw[ key ] === undefined ) );
	assert.equal( plain( t.transformPatch( { type: 'svg', name: 'Seal' }, 'signature' ) ).name, 'Seal', 'a name given stays' );
} );

test( 'a signature becomes an SVG with the default icon on a 24 x 24 viewBox', () => {
	const patch = plain( t.transformPatch( { type: 'signature', name: 'Signature' }, 'svg' ) );
	assert.equal( patch.type, 'svg' );
	assert.equal( patch.name, 'SVG' );
	assert.equal( patch.vw, 24 );
	assert.equal( patch.vh, 24 );
	assert.equal( patch.paths.length, 1 );
	assert.equal( patch.lock, 1, 'a drawing keeps its proportion: the aspect ratio is locked' );
	assert.equal( plain( t.transformPatch( { type: 'signature', w: 120, h: 40 }, 'svg' ) ).lock, 3, 'with the ratio of the box it has' );
} );

test( 'a text becomes a date of emission: it gets the slot and gives its words up', () => {
	const raw = t.transformPatch( { type: 'text', name: 'Text', runs: [ { text: 'Hello' } ] }, 'date-of-emission' );
	assert.equal( raw.slot, 'date-of-emission' );
	assert.equal( raw.name, 'Date of emission' );
	assert.ok( [ 'runs', 'text', 'variants' ].every( ( key ) => key in raw && raw[ key ] === undefined ) );
} );

test( 'a date of emission becomes a text that keeps the date, in the format it had', () => {
	const blank = plain( t.transformPatch( { type: 'text', slot: 'date-of-emission', name: 'Date of emission', runs: [] }, 'text' ) );
	assert.equal( blank.slot, undefined );
	assert.equal( blank.name, 'Text' );
	assert.deepEqual( blank.runs, [ { field: 'issued_date' } ] );
	const worded = plain( t.transformPatch( { type: 'text', slot: 'date-of-emission', runs: [ { text: 'd/m/Y' } ] }, 'text' ) );
	assert.deepEqual( worded.runs, [ { field: 'issued_date', format: 'd/m/Y' } ] );
} );
