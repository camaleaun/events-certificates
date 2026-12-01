/**
 * When a text opens ready to type (src/editor/edit-mode.ts, docs/decisions/0082): a text that is new or empty, as a new paragraph of the post editor. Run: npm run test:js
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
	stdin: { contents: "import * as e from './src/editor/edit-mode'; window.e = e;", resolveDir: root, loader: 'ts' },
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
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const e = sandbox.window.e;
const text = ( extra ) => ( { id: 't', type: 'text', name: 'Text', x: 0, y: 0, w: 240, ...extra } );

test( 'a new or empty text opens in edit', () => {
	assert.equal( e.opensInEdit( text(), 'en_US' ), true, 'new: no runs' );
	assert.equal( e.opensInEdit( text( { runs: [ { text: '' } ] } ), 'en_US' ), true );
	assert.equal( e.opensInEdit( text( { runs: [ { text: '   ' } ] } ), 'en_US' ), true, 'spaces only' );
	assert.equal( e.opensInEdit( text( { color: '$text', size: 20 } ), 'en_US' ), true, 'empty with a style' );
	assert.equal( e.opensInEdit( text( { locked: { move: true } } ), 'en_US' ), true, 'a lock only stops moving and removing' );
	assert.equal( e.opensInEdit( text( { variants: { pt_BR: [ { text: 'Olá' } ] } } ), 'en_US' ), true, 'empty in the language shown, though it has words in another' );
} );

test( 'a text with words, fields, a date format or hidden does not', () => {
	assert.equal( e.opensInEdit( text( { runs: [ { text: 'Hi' } ] } ), 'en_US' ), false );
	assert.equal( e.opensInEdit( text( { runs: [ { field: 'name' } ] } ), 'en_US' ), false, 'a field is not empty' );
	assert.equal( e.opensInEdit( text( { slot: 'date-of-emission' } ), 'en_US' ), false, 'its empty value is the site\'s date format' );
	assert.equal( e.opensInEdit( text( { hidden: true } ), 'en_US' ), false, 'hidden in the editor: nothing to type in' );
	assert.equal( e.opensInEdit( { id: 'r', type: 'rect', x: 0, y: 0, w: 1, h: 1 }, 'en_US' ), false );
	assert.equal( e.opensInEdit( text( { runs: [ { text: 'Olá' } ] } ), 'pt_BR' ), false, 'it shows its words in a language that has no variant' );
	assert.equal( e.opensInEdit( undefined, 'en_US' ), false );
} );

test( 'only one selected text opens by itself', () => {
	assert.equal( e.opensOnSelect( [ 't' ], text(), 'en_US' ), true );
	assert.equal( e.opensOnSelect( [ 't', 'u' ], text(), 'en_US' ), false );
	assert.equal( e.opensOnSelect( [], text(), 'en_US' ), false );
	assert.equal( e.opensOnSelect( [ 't' ], undefined, 'en_US' ), false );
} );

test( 'a text with no words in any language is blank everywhere (a block can take its place)', () => {
	const blankRuns = ( list ) => e.blankRuns( list );
	assert.equal( blankRuns( [] ), true );
	assert.equal( blankRuns( [ { text: ' ' } ] ), true );
	assert.equal( blankRuns( [ { field: 'name' } ] ), false );
	assert.equal( e.blankEverywhere( text(), [], 'en_US', 'en_US' ), true );
	assert.equal( e.blankEverywhere( text( { variants: { pt_BR: [ { text: 'Olá' } ] } } ), [], 'en_US', 'en_US' ), false, 'words in another language' );
	assert.equal( e.blankEverywhere( text( { runs: [ { text: 'Hi' } ] } ), [], 'pt_BR', 'en_US' ), false, 'the default words are shown in the other language' );
	assert.equal( e.blankEverywhere( text(), [ { text: 'x' } ], 'en_US', 'en_US' ), false, 'what was typed' );
} );
