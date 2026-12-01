/**
 * A block is hidden in the editor, in the published content, or in both (src/editor/hidden.ts, docs/decisions/0078): what the Hide dialog shows, and what it writes. Run: npm run test:js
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
	stdin: { contents: "import * as h from './src/editor/hidden'; import * as t from './src/editor/tree'; window.h = h; window.t = t;", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	write: false,
	plugins: [
		{
			name: 'stub-i18n',
			setup( build ) {
				build.onResolve( { filter: /^@wordpress\/i18n$/ }, () => ( { path: 'i18n', namespace: 'stub' } ) );
				build.onLoad( { filter: /.*/, namespace: 'stub' }, () => ( { contents: 'export const __ = ( s ) => s; export const sprintf = ( s, ...a ) => a.reduce( ( t, v ) => t.replace( "%s", v ), s );', loader: 'js' } ) );
			},
		},
	],
} );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const { h, t } = sandbox.window;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const rect = ( id, hidden ) => ( { id, type: 'rect', x: 0, y: 0, w: 10, h: 10, ...( hidden === undefined ? {} : { hidden } ) } );

test( 'hiddenIn says where an element is hidden: both (true), or the one place', () => {
	assert.equal( h.hiddenIn( rect( 'a', true ), 'edit' ), true );
	assert.equal( h.hiddenIn( rect( 'a', true ), 'view' ), true );
	assert.equal( h.hiddenIn( rect( 'a', { view: true } ), 'view' ), true );
	assert.equal( h.hiddenIn( rect( 'a', { view: true } ), 'edit' ), false );
	assert.equal( h.hiddenIn( rect( 'a' ), 'edit' ), false );
	assert.equal( h.hiddenAnywhere( rect( 'a', { edit: true } ) ), true );
	assert.equal( h.hiddenAnywhere( rect( 'a' ) ), false );
} );

test( 'the dialog shows each place as on, off, or mixed (several blocks that differ)', () => {
	const els = [ rect( 'a', true ), rect( 'b', { view: true } ), rect( 'c' ) ];
	assert.equal( h.hiddenState( [ rect( 'a', true ) ], 'edit' ), 'on' );
	assert.equal( h.hiddenState( [ rect( 'a' ) ], 'edit' ), 'off' );
	assert.equal( h.hiddenState( els, 'edit' ), 'mixed' );
	assert.equal( h.hiddenState( els.slice( 0, 2 ), 'view' ), 'on' );
	assert.equal( h.hiddenState( els.slice( 0, 2 ), 'edit' ), 'mixed' );
	assert.equal( h.hiddenState( [], 'view' ), 'off' );
} );

test( 'what the dialog writes: true for both, an object for one, nothing for neither', () => {
	assert.equal( h.hiddenValue( { edit: true, view: true } ), true );
	assert.deepEqual( plain( h.hiddenValue( { edit: true, view: false } ) ), { edit: true } );
	assert.deepEqual( plain( h.hiddenValue( { edit: false, view: true } ) ), { view: true } );
	assert.equal( h.hiddenValue( { edit: false, view: false } ), undefined );
} );

test( 'setHidden sets the places on several elements, and a place left as it is keeps what each has', () => {
	const list = [ rect( 'a', { edit: true } ), rect( 'b' ), { id: 'g', type: 'group', x: 0, y: 0, w: 50, h: 50, children: [ rect( 'c', true ) ] } ];
	const both = t.setHidden( list, [ 'a', 'b' ], { edit: true, view: true } );
	assert.equal( t.findEl( both, 'a' ).hidden, true );
	assert.equal( t.findEl( both, 'b' ).hidden, true );
	const viewOnly = t.setHidden( list, [ 'a', 'b' ], { view: true } );
	assert.equal( t.findEl( viewOnly, 'a' ).hidden, true, 'a was hidden in the editor and now in the view too: both' );
	assert.deepEqual( plain( t.findEl( viewOnly, 'b' ).hidden ), { view: true } );
	const shown = t.setHidden( list, [ 'a' ], { edit: false, view: false } );
	assert.equal( t.findEl( shown, 'a' ).hidden, undefined, 'hidden nowhere: no hidden' );
	const inGroup = t.setHidden( list, [ 'c' ], { edit: false } );
	assert.deepEqual( plain( t.findEl( inGroup, 'c' ).hidden ), { view: true }, 'hidden everywhere, then not in the editor: the view only' );
} );

test( 'the quick generator and the PDF flatten the elements as the published content: what is hidden there is out', () => {
	const page = { w: 100, h: 100, safe: 0 };
	const list = [ rect( 'a', true ), rect( 'b', { edit: true } ), rect( 'c', { view: true } ), rect( 'd' ) ];
	assert.deepEqual( plain( t.flattenTree( list, page ).map( ( e ) => e.id ) ), [ 'b', 'd' ] );
} );
