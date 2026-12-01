/**
 * A new text is empty (it shows a placeholder, never the word "Text"), and a text that is emptied is stored with no words (src/editor/model.ts, docs/decisions/0062). Run: npm run test:js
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
	stdin: { contents: "import * as model from './src/editor/model'; window.model = model;", resolveDir: root, loader: 'ts' },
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
const m = sandbox.window.model;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const design = { page: { w: 800, h: 600, bg: '$background', safe: 0 }, colors: {}, palette: [], elements: [] };

test( 'a new text says nothing: no words, no size, no height and no alignment (it takes the page\'s)', () => {
	const el = plain( m.create( 'text', design ) );
	assert.equal( el.type, 'text' );
	for ( const key of [ 'runs', 'text', 'size', 'h', 'align' ] ) {
		assert.equal( key in el, false, key );
	}
	assert.deepEqual( plain( m.runsOf( el ) ), [] );
	assert.equal( el.name, 'Text', 'it keeps its name: the layers call it by it' );
	assert.equal( 'h' in plain( m.create( 'date-of-emission', design ) ), false );
	assert.equal( 'align' in plain( m.create( 'date-of-emission', design ) ), false );
} );

test( 'editing the words in a language: the site language writes the words, another writes its variant, and a blank or equal one goes back to the default', () => {
	const text = ( extra ) => ( { id: 't', type: 'text', x: 0, y: 0, w: 50, font: 'Sans-serif', weight: 400, color: '$text', ...extra } );
	const hello = [ { text: 'Hello' } ];
	const hola = [ { text: 'Hola' } ];
	const edit = ( original, runs, lang ) => plain( m.editedLanguagePatch( original, runs, lang, 'pt_BR' ) );
	const eq = ( actual, expected ) => assert.deepEqual( actual, plain( expected ) );
	// The site language: the words (and a leftover variant of the old panel is folded).
	eq( edit( text( { runs: hello } ), hola, 'pt_BR' ), { runs: hola, text: undefined } );
	eq( edit( text( { runs: hello, variants: { pt_BR: [ { text: 'Old' } ], es_ES: hola } } ), hola, 'pt-BR' ), { runs: hola, text: undefined, variants: { es_ES: hola } } );
	// Another language: its variant; the other variants stay.
	eq( edit( text( { runs: hello } ), hola, 'es_ES' ), { variants: { es_ES: hola } } );
	eq( edit( text( { runs: hello, variants: { fr_FR: [ { text: 'Salut' } ] } } ), hola, 'es-ES' ), { variants: { fr_FR: [ { text: 'Salut' } ], es_ES: hola } } );
	// Blank or equal to the default: the variant goes, and the last one takes `variants` off.
	eq( edit( text( { runs: hello, variants: { es_ES: hola } } ), [ { text: ' ' } ], 'es_ES' ), { variants: undefined } );
	eq( edit( text( { runs: hello, variants: { es_ES: hola, fr_FR: hola } } ), hello, 'es_ES' ), { variants: { fr_FR: hola } } );
	// A text with no default words: what is typed becomes the default, so the site language never prints nothing.
	eq( edit( text(), hola, 'es_ES' ), { runs: hola, text: undefined } );
	// Nothing changed.
	assert.equal( m.editedLanguagePatch( text( { runs: hello, variants: { es_ES: hola } } ), hola, 'es_ES', 'pt_BR' ), null );
	assert.equal( m.editedLanguagePatch( text( { runs: hello } ), hello, 'es_ES', 'pt_BR' ), null, 'the default words shown in another language: no variant to make' );
	assert.equal( m.editedLanguagePatch( text( { runs: hello } ), hello, 'pt_BR', 'pt_BR' ), null );
} );

test( 'opening an empty text for typing and leaving without a word writes nothing (no false "Unsaved")', () => {
	const text = ( extra ) => ( { id: 't', type: 'text', x: 0, y: 0, w: 10, ...extra } );
	assert.equal( m.editedLanguagePatch( text( {} ), [ { text: '' } ], 'pt_BR', 'pt_BR' ), null, 'a blank edit of a text that had no words, in the site language' );
	assert.equal( m.editedLanguagePatch( text( {} ), [], 'pt_BR', 'pt_BR' ), null );
	assert.notEqual( m.editedLanguagePatch( text( { runs: [ { text: 'Hi' } ] } ), [ { text: '' } ], 'pt_BR', 'pt_BR' ), null, 'words emptied: it is a change' );
} );
