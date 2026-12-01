/**
 * The Options menu of a block: the toolbar's and the List's are one list, in the post editor's order with its shortcuts (src/editor/options-menu.ts). Run: npm run test:js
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
	stdin: { contents: "import * as m from './src/editor/options-menu'; window.m = m;", resolveDir: root, loader: 'ts' },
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
const { optionsMenu } = sandbox.window.m;
const base = { mac: true, count: 1, oneGroup: false, canGroup: true, allLocked: false, hiddenAnywhere: false, required: false, editing: false };
const ids = ( input ) => JSON.parse( JSON.stringify( optionsMenu( { ...base, ...input } ).map( ( s ) => s.entries.map( ( e ) => e.id ) ) ) );
const entry = ( input, id ) => optionsMenu( { ...base, ...input } ).flatMap( ( s ) => s.entries ).find( ( e ) => e.id === id );

test( 'one block: the post editor\'s order, and no Bring to front / Send to back', () => {
	assert.deepEqual( ids( {} ), [
		[ 'copy', 'cut', 'duplicate', 'add-before', 'add-after' ],
		[ 'group', 'lock', 'rename', 'visibility' ],
		[ 'delete' ],
	] );
} );

test( 'the shortcuts are the post editor\'s (and written for the platform)', () => {
	assert.equal( entry( {}, 'copy' ).shortcut, '⌘C' );
	assert.equal( entry( {}, 'cut' ).shortcut, '⌘X' );
	assert.equal( entry( {}, 'duplicate' ).shortcut, '⇧⌘D' );
	assert.equal( entry( {}, 'add-before' ).shortcut, '⌥⌘T' );
	assert.equal( entry( {}, 'add-after' ).shortcut, '⌥⌘Y' );
	assert.equal( entry( {}, 'group' ).shortcut, '⌘G' );
	assert.equal( entry( {}, 'rename' ).shortcut, '⌥⌘R' );
	assert.equal( entry( {}, 'visibility' ).shortcut, '⇧⌘H' );
	assert.equal( entry( {}, 'delete' ).shortcut, '⌃⌥Z' );
	assert.equal( entry( { mac: false }, 'duplicate' ).shortcut, 'Ctrl+Shift+D' );
	assert.equal( entry( { mac: false }, 'delete' ).shortcut, 'Shift+Alt+Z' );
	assert.equal( entry( {}, 'lock' ).shortcut, undefined, 'the post has no shortcut for Lock' );
} );

test( 'Lock and Hide say what they will do', () => {
	assert.equal( entry( {}, 'lock' ).label, 'Lock' );
	assert.equal( entry( { allLocked: true }, 'lock' ).label, 'Unlock' );
	assert.equal( entry( {}, 'visibility' ).label, 'Hide' );
	assert.equal( entry( { hiddenAnywhere: true }, 'visibility' ).label, 'Show' );
} );

test( 'a group is ungrouped, and a block that cannot be grouped has no Group', () => {
	assert.deepEqual( ids( { oneGroup: true } )[ 1 ], [ 'ungroup', 'lock', 'rename', 'visibility' ] );
	assert.equal( entry( { oneGroup: true }, 'ungroup' ).shortcut, '⇧⌘G' );
	assert.deepEqual( ids( { canGroup: false } )[ 1 ], [ 'lock', 'rename', 'visibility' ] );
} );

test( 'several blocks: Align, the ways to group (Grid only when it is offered: the flag evcert_editor_grid), no Rename and no Add before / after', () => {
	assert.deepEqual( ids( { count: 3 } ), [
		[ 'copy', 'cut', 'duplicate' ],
		[ 'align-left', 'align-center', 'align-right', 'align-top', 'align-middle', 'align-bottom' ],
		[ 'group', 'row', 'stack', 'lock', 'visibility' ],
		[ 'delete' ],
	] );
	assert.deepEqual( ids( { count: 3, grid: true } )[ 2 ], [ 'group', 'row', 'stack', 'grid', 'lock', 'visibility' ], 'the flag brings it back' );
	assert.equal( optionsMenu( { ...base, count: 3 } )[ 1 ].label, 'Align' );
	assert.equal( entry( { count: 3 }, 'row' ).shortcut, undefined );
} );

test( 'what has to stay cannot be cut or deleted, and says why', () => {
	assert.equal( entry( { required: true }, 'cut' ).disabled, true );
	assert.equal( entry( { required: true }, 'delete' ).disabled, true );
	assert.match( entry( { required: true }, 'delete' ).info, /Required/ );
	assert.equal( entry( {}, 'delete' ).disabled, false );
} );

test( 'while a text is edited Group and Add before / after are offered too (a new text starts in edit)', () => {
	assert.deepEqual( ids( { editing: true } ), ids( {} ), 'the same menu as in move and resize' );
	assert.ok( ids( { editing: true } )[ 0 ].includes( 'add-before' ) );
	assert.deepEqual( ids( { editing: true } )[ 1 ], [ 'group', 'lock', 'rename', 'visibility' ] );
} );
