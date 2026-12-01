/**
 * The "/" that opens the list of blocks in a text, as the "/" of the post editor does, and the "[[" that opens the list of fields (src/editor/slash.ts, docs/decisions/0081). Run: npm run test:js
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
	stdin: { contents: "import * as s from './src/editor/slash'; window.s = s;", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	write: false,
	plugins: [
		{
			name: 'stub-i18n',
			setup( build ) {
				build.onResolve( { filter: /^@wordpress\/i18n$/ }, () => ( { path: 'i18n', namespace: 'stub' } ) );
				build.onLoad( { filter: /.*/, namespace: 'stub' }, () => ( { contents: 'export const __ = ( s ) => s; export const _n = ( one, many, n ) => ( n === 1 ? one : many ); export const sprintf = ( s, ...a ) => a.reduce( ( t, v ) => t.replace( "%d", v ), s );', loader: 'js' } ) );
			},
		},
	],
} );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const s = sandbox.window.s;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

test( 'a "/" at the start, or after a space, opens the list; what is typed after it filters it', () => {
	assert.deepEqual( plain( s.slashAt( '/' ) ), { start: 0, query: '' } );
	assert.deepEqual( plain( s.slashAt( '/na' ) ), { start: 0, query: 'na' } );
	assert.deepEqual( plain( s.slashAt( 'Dear /ev' ) ), { start: 5, query: 'ev' } );
	assert.deepEqual( plain( s.slashAt( 'a\n/x' ) ), { start: 2, query: 'x' }, 'after a new line too' );
});

test( 'a "/" inside a word, or followed by a space, is only a slash', () => {
	assert.equal( s.slashAt( 'and/or' ), null );
	assert.equal( s.slashAt( 'http://x' ), null );
	assert.equal( s.slashAt( '/ev ent' ), null, 'a space closes it' );
	assert.equal( s.slashAt( '' ), null );
	assert.equal( s.slashAt( 'no slash' ), null );
} );

test( 'the list is the fields whose name has what was typed, the values before the standard texts, in the order they are in', () => {
	const entries = [
		[ 'name', { label: 'Participant name' } ],
		[ 'event', { label: 'Event' } ],
		[ 'event_date', { label: 'Event date' } ],
		[ 'title_text', { label: 'Certificate of participation', group: 'text' } ],
		[ 'intro_text', { label: 'This is to certify that', group: 'text' } ],
	];
	assert.deepEqual( plain( s.matchFields( entries, '' ) ), [ 'name', 'event', 'event_date', 'title_text', 'intro_text' ] );
	assert.deepEqual( plain( s.matchFields( entries, 'event' ) ), [ 'event', 'event_date' ] );
	assert.deepEqual( plain( s.matchFields( entries, 'PART' ) ), [ 'name', 'title_text' ], 'the case does not matter; the label is searched, and the standard texts come last' );
	assert.deepEqual( plain( s.matchFields( entries, 'name' ) ), [ 'name' ], 'the key counts too' );
	assert.deepEqual( plain( s.matchFields( entries, 'zzz' ) ), [] );
} );

test( 'the placeholder of an empty text says what "/" and "[[" do', () => {
	assert.equal( s.textPlaceholder(), 'Block / and Field [[' );
} );

test( '"[[" opens the list of fields anywhere in a text; what is typed after it filters it', () => {
	assert.deepEqual( plain( s.fieldsAt( '[[' ) ), { start: 0, query: '' } );
	assert.deepEqual( plain( s.fieldsAt( 'Dear [[ev' ) ), { start: 5, query: 'ev' } );
	assert.deepEqual( plain( s.fieldsAt( 'x[[na' ) ), { start: 1, query: 'na' }, 'in the middle of a word too' );
	assert.deepEqual( plain( s.fieldsAt( '[[issued_date' ) ), { start: 0, query: 'issued_date' }, 'the underscore is part of a field' );
	assert.deepEqual( plain( s.fieldsAt( '[[[na' ) ), { start: 1, query: 'na' }, 'the last two brackets' );
} );

test( 'a "[[" that is closed, spaced or not a "[[" opens nothing', () => {
	assert.equal( s.fieldsAt( '[[name]]' ), null, 'a field typed by hand is text' );
	assert.equal( s.fieldsAt( '[[name]' ), null );
	assert.equal( s.fieldsAt( '[[na me' ), null, 'a space closes it' );
	assert.equal( s.fieldsAt( '[[a:b' ), null );
	assert.equal( s.fieldsAt( 'a[b' ), null );
	assert.equal( s.fieldsAt( '[' ), null );
	assert.equal( s.fieldsAt( '' ), null );
} );

test( 'the list of blocks is the items whose title starts with what was typed, then contains it, then has it in its words', () => {
	const items = [
		{ type: 'text', title: 'Text', keywords: 'paragraph heading title' },
		{ type: 'rect', title: 'Rectangle', keywords: 'square shape box frame' },
		{ type: 'ellipse', title: 'Ellipse', keywords: 'circle shape ring' },
		{ type: 'image', title: 'Image', keywords: 'logo picture png jpg' },
		{ type: 'logo', title: 'Logo', keywords: 'logo picture community brand badge' },
		{ type: 'date-of-emission', title: 'Date of emission', keywords: 'date issue issued emission calendar' },
		{ type: 'verification', title: 'Verification', keywords: 'qr code verify authenticity hint' },
	];
	const types = ( query ) => plain( s.matchBlocks( items, query ) ).map( ( i ) => i.type );
	assert.equal( types( '' ).length, 7, 'nothing typed: all of them, in order' );
	assert.deepEqual( types( 'im' ), [ 'image' ] );
	assert.deepEqual( types( 'pict' ), [ 'image', 'logo' ], 'in the words, in the order of the list' );
	assert.deepEqual( types( 'RECT' ), [ 'rect' ], 'the case does not matter' );
	assert.deepEqual( types( 'qr' ), [ 'verification' ] );
	assert.deepEqual( types( 'circle' ), [ 'ellipse' ] );
	assert.equal( types( 'e' )[ 0 ], 'ellipse', 'Ellipse starts with e' );
	assert.deepEqual( types( 'zzz' ), [] );
	assert.deepEqual( types( 'la' ), [], 'no title or word has it' );
} );

test( 'the "/" and what was typed after it leave the text, and so does the space before it when nothing but a space follows', () => {
	assert.equal( s.withoutTrigger( 'Dear /ima', 5, 9 ), 'Dear' );
	assert.equal( s.withoutTrigger( 'Dear /ima John', 5, 9 ), 'Dear John' );
	assert.equal( s.withoutTrigger( '/x', 0, 2 ), '' );
	assert.equal( s.withoutTrigger( 'a/b', 1, 3 ), 'a', 'no space before: only the trigger goes' );
} );

test( 'a block takes the place of an empty text; after a text with words, or one that has to stay, it goes right after', () => {
	assert.equal( s.slashOutcome( { blankEverywhere: true, required: false, removeLocked: false } ), 'replace' );
	assert.equal( s.slashOutcome( { blankEverywhere: false, required: false, removeLocked: false } ), 'after', 'words, in any language' );
	assert.equal( s.slashOutcome( { blankEverywhere: true, required: true, removeLocked: false } ), 'after', 'it has to be on every certificate' );
	assert.equal( s.slashOutcome( { blankEverywhere: true, required: false, removeLocked: true } ), 'after', 'it cannot be removed' );
} );

test( 'the list of blocks shows nine, as the post editor\'s, and the rest is found by typing', () => {
	const items = Array.from( { length: 11 }, ( _, i ) => ( { type: `t${ i }`, title: i === 9 ? 'Signature' : i === 10 ? 'Verification' : `Block ${ i }`, keywords: '' } ) );
	const types = ( query ) => plain( s.shownBlocks( items, query ) ).map( ( item ) => item.type );
	assert.equal( types( '' ).length, 9 );
	assert.deepEqual( types( '' ), items.slice( 0, 9 ).map( ( item ) => item.type ) );
	assert.deepEqual( types( 'signa' ), [ 't9' ], 'the tenth is found by typing' );
	assert.deepEqual( types( 'verif' ), [ 't10' ] );
} );

test( 'each option of a list has an id of its own, for aria-activedescendant', () => {
	assert.equal( s.optionId( 'list-1', 'rect' ), 'list-1-rect' );
	assert.notEqual( s.optionId( 'list-1', 'rect' ), s.optionId( 'list-2', 'rect' ) );
	assert.equal( s.optionId( 'list-1', 'a b' ), 'list-1-a-b', 'no spaces in an id' );
} );

test( 'the number of results is said as the core says it', () => {
	assert.equal( s.resultsMessage( 0 ), 'No results.' );
	assert.equal( s.resultsMessage( 1 ), '1 result found, use up and down arrow keys to navigate.' );
	assert.equal( s.resultsMessage( 5 ), '5 results found, use up and down arrow keys to navigate.' );
} );
