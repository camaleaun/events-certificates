/**
 * Copying and pasting elements: what goes on the clipboard and where a paste puts them (src/editor/clipboard.ts). Run: npm run test:js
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
	stdin: { contents: "import * as clipboard from './src/editor/clipboard'; import * as tree from './src/editor/tree'; import * as dialect from './src/editor/dialect'; import * as draw from '@camaleaun/draw'; window.clipboard = clipboard; window.tree = tree; window.dialect = dialect; window.draw = draw;", resolveDir: root, loader: 'ts' },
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
const c = sandbox.window.clipboard;
const t = sandbox.window.tree;
const dialect = sandbox.window.dialect;
const draw = sandbox.window.draw;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

const page = { w: 800, h: 600, safe: 0 };
const rect = ( id, x, y, w, h, more = {} ) => ( { id, type: 'rect', x, y, w, h, fill: '#000000', ...more } );
const group = ( id, x, y, w, h, children ) => ( { id, type: 'group', x, y, w, h, children } );
const tree = () => [ rect( 'a', 0, 0, 10, 10 ), group( 'g', 50, 50, 100, 100, [ rect( 'b', 10, 10, 5, 5 ), rect( 'c', 20, 20, 5, 5 ) ] ), rect( 'e', 300, 0, 10, 10 ), { id: 'q', type: 'qr', x: 400, y: 0, w: 10, h: 10 } ];
const design = { page, colors: { primary: { name: 'Primary', light: '#3858e9' } }, palette: [ { slug: 'white', color: '#ffffff' } ], elements: [] };

test( 'a copy has the elements as they are on the page, and none that is in another that is copied too', () => {
	const out = c.copyPayload( tree(), page, [ 'b', 'e' ], design );
	assert.equal( out.version, 1 );
	assert.deepEqual( plain( out.elements.map( ( e ) => [ e.id, e.x, e.y ] ) ), [ [ 'b', 60, 60 ], [ 'e', 300, 0 ] ], 'b is in a group at 50, 50: on the page it is at 60, 60' );
	const both = c.copyPayload( tree(), page, [ 'g', 'b' ], design );
	assert.deepEqual( plain( both.elements.map( ( e ) => e.id ) ), [ 'g' ], 'b is in g, which is copied whole' );
	assert.equal( both.elements[ 0 ].children.length, 2 );
} );

test( 'the markup of blocks of a copy is found in the html, or in the plain text (what a text editor gave back)', () => {
	const markup = '<!-- wp:events-certificates/certificate-text {"x":1} /-->';
	assert.equal( c.blockMarkupOf( markup, '' ), markup, 'in the html' );
	assert.equal( c.blockMarkupOf( '', markup ), markup, 'in the plain text: the copy was pasted in a text editor and copied back' );
	assert.equal( c.blockMarkupOf( '<p>x</p>', markup ), markup, 'the html says none, the plain text does' );
	assert.equal( c.blockMarkupOf( '<p>Dear Ana</p>', 'Dear Ana' ), '', 'words are not blocks' );
	assert.equal( c.blockMarkupOf( '', '<!-- wp:paragraph --><p>x</p><!-- /wp:paragraph -->' ), '', 'blocks of another plugin are not ours' );
} );

// The text of the owner's example: anchored to the page, locked, with a text by language, a line height and a letter spacing.
const owner = () => ( {
	id: 'body', type: 'text', locked: { move: true, remove: true },
	layout: { h: { mode: 'center', start: '184.2px', size: '473.5px' }, v: { mode: 'center', start: '30px', size: '54px' }, ref: 'page' },
	align: 'center',
	runs: [ { text: 'This certificate is presented for actively participating in the ' }, { field: 'event' }, { text: ' event, held in ' }, { field: 'location', b: true }, { text: '.' } ],
	variants: { pt_BR: [ { text: 'Este certificado é concedido pela participação ativa no evento ' }, { field: 'event' }, { text: '.' } ] },
	font: 'Inter', size: 13, color: '#1a1919', lh: 1.4, ls: '-0.02em',
} );
// What the file says of an element (the export): the first child of the certificate's block, with the indentation the copy does not have.
const exported = ( el ) => draw.parse( draw.toMarkup( dialect.toFile( { page: { width: '297mm', height: '210mm' }, elements: [ el ] } ), dialect.BLOCK_OPTIONS ) )[ 0 ].children[ 0 ];

test( 'a copy is the markup of the file for the elements, with no certificate around them', () => {
	const markup = c.copyMarkup( [ owner() ] );
	assert.ok( ! /wp:events-certificates\/certificate \{/.test( markup ), 'no root block' );
	const blocks = plain( draw.parse( markup ) );
	assert.equal( blocks.length, 1 );
	assert.deepEqual( blocks[ 0 ], plain( exported( owner() ) ), 'the same block as the export has for that element' );
	assert.equal( blocks[ 0 ].name, 'events-certificates/certificate-text' );
	assert.ok( markup.includes( '[[event]]' ) && markup.includes( '**[[location]]**' ), 'the text is written as text' );
} );

test( 'a paste of that markup is the element again, whatever it said: a length, a color of the theme, a group', () => {
	const back = ( els ) => plain( c.elementsOfMarkup( c.copyMarkup( els ) ) );
	assert.deepEqual( back( [ owner() ] ), [ owner() ] );
	assert.deepEqual( back( [ { ...owner(), size: '4.4mm' } ] ), [ { ...owner(), size: '4.4mm' } ] );
	const grouped = { id: 'frame', type: 'group', x: 10, y: 10, w: 200, h: 100, arrange: 'row', gap: 4, children: [
		{ id: 'frame-rect-1', type: 'rect', x: 0, y: 0, w: 20, h: 20, fill: '$primary', layout: { h: { mode: 'start', start: '0px', size: '20px' }, v: { mode: 'start', start: '0px', size: '20px' }, ref: 'parent' } },
	] };
	const out = back( [ grouped ] );
	assert.equal( out[ 0 ].type, 'group' );
	assert.equal( out[ 0 ].children[ 0 ].fill, '$primary', 'a color of the theme comes back as one' );
	assert.equal( out[ 0 ].children[ 0 ].layout.ref, 'parent' );
	assert.ok( ! /var:preset/.test( JSON.stringify( out ) ) );
} );

test( 'a paste reads a whole certificate, and not what is not ours', () => {
	const whole = draw.toMarkup( dialect.toFile( { page: { width: '297mm', height: '210mm' }, elements: [ owner() ] } ), dialect.BLOCK_OPTIONS );
	assert.deepEqual( plain( c.elementsOfMarkup( whole ) ), [ owner() ], 'a whole certificate gives its elements' );
	assert.equal( c.elementsOfMarkup( '<!-- wp:paragraph --><p>x</p><!-- /wp:paragraph -->' ), null );
	assert.equal( c.elementsOfMarkup( 'just words' ), null );
	assert.deepEqual( plain( c.elementsOfMarkup( '<!-- wp:events-certificates/certificate-rect {"metadata":{"name":"Frame"},"x":1} /-->' ) )[ 0 ].name, 'Frame', 'the name of a block of the post editor' );
} );

test( 'a paste has new ids, goes in the selected group when it holds them, and keeps its place on the page', () => {
	const copy = c.copyPayload( tree(), page, [ 'e' ], design );
	const out = c.pasteEls( tree(), page, copy.elements, { selected: [ 'g' ], offset: 0 } );
	const g = t.findEl( out.list, 'g' );
	assert.equal( g.children.length, 3, 'in the group, at the end' );
	assert.equal( out.ids.length, 1 );
	assert.notEqual( out.ids[ 0 ], 'e' );
	const pasted = t.findEl( out.list, out.ids[ 0 ] );
	assert.deepEqual( [ pasted.x, pasted.y ], [ 250, -50 ], 'from the corner of the group: 300 - 50, 0 - 50' );
} );

test( 'with something selected a paste goes right after it, in its own list; with nothing, at the end of the page', () => {
	const copy = c.copyPayload( tree(), page, [ 'e' ], design );
	const after = c.pasteEls( tree(), page, copy.elements, { selected: [ 'a' ], offset: 0 } );
	assert.deepEqual( plain( after.list.map( ( e ) => e.id ) ).slice( 0, 2 ), [ 'a', after.ids[ 0 ] ] );
	const inGroup = c.pasteEls( tree(), page, copy.elements, { selected: [ 'b' ], offset: 0 } );
	assert.deepEqual( plain( t.findEl( inGroup.list, 'g' ).children.map( ( e ) => e.id ) ).slice( 0, 2 ), [ 'b', inGroup.ids[ 0 ] ], 'in the group of what is selected' );
	const none = c.pasteEls( tree(), page, copy.elements, { selected: [], offset: 0 } );
	assert.equal( none.list[ none.list.length - 1 ].id, none.ids[ 0 ] );
	const front = c.pasteEls( tree(), page, copy.elements, { selected: [ 'a', 'e' ], offset: 0 } );
	assert.equal( front.list.findIndex( ( e ) => e.id === front.ids[ 0 ] ), front.list.findIndex( ( e ) => e.id === 'e' ) + 1, 'after the one at the front of the selection' );
} );

test( 'a paste is moved by the offset, and refused when there would be too many elements', () => {
	const copy = c.copyPayload( tree(), page, [ 'e' ], design );
	const out = c.pasteEls( tree(), page, copy.elements, { selected: [], offset: 10 } );
	assert.deepEqual( plain( [ out.list[ out.list.length - 1 ].x, out.list[ out.list.length - 1 ].y ] ), [ 310, 10 ] );
	assert.equal( c.pasteEls( tree(), page, copy.elements, { selected: [], offset: 0, max: 6 } ), null, 'six in all: no room for one more' );
} );

test( 'the code of authenticity is not pasted when the certificate has one', () => {
	const copy = c.copyPayload( tree(), page, [ 'q', 'e' ], design );
	const out = c.pasteEls( tree(), page, copy.elements, { selected: [], offset: 0 } );
	assert.equal( out.ids.length, 1, 'only e' );
	assert.equal( out.list.filter( ( e ) => e.type === 'qr' ).length, 1 );
} );

test( 'a color of the theme that the other template does not have becomes its color', () => {
	const els = [ rect( 'r', 0, 0, 1, 1, { fill: '$primary', stroke: '$white' } ), rect( 's', 0, 0, 1, 1, { fill: '$kept' } ) ];
	const target = { page, colors: { kept: { name: 'Kept', light: '#111111' } }, palette: [], elements: [] };
	const out = plain( c.adoptColors( els, design, target ) );
	assert.deepEqual( [ out[ 0 ].fill, out[ 0 ].stroke ], [ '#3858e9', '#ffffff' ], 'primary and white are not there: the values' );
	assert.equal( out[ 1 ].fill, '$kept', 'one that is there stays a reference' );
} );
