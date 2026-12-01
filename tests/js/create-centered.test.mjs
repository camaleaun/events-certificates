/**
 * A new block is born at the center of its box, from the center with an offset of 0 on both axes (docs/decisions/0093). Run: npm run test:js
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
	stdin: { contents: "import * as m from './src/editor/model'; window.model = m;", resolveDir: root, loader: 'ts' },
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
const m = sandbox.window.model;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

const design = { page: { w: 842, h: 595, safe: 28, bg: '$background' }, colors: {}, palette: [], elements: [] };
const TYPES = [ 'text', 'rect', 'ellipse', 'svg', 'image', 'signature', 'qr', 'verification', 'logo', 'date-of-emission' ];

test( 'every block but a line and a bare group is born centered: both axes from the center with an offset of 0, the size it has', () => {
	for ( const type of TYPES ) {
		const el = plain( m.create( type, design ) );
		assert.equal( el.layout.ref, 'page', type );
		for ( const [ key, total, size ] of [ [ 'h', 842, el.w ], [ 'v', 595, m.heightOf( el ) ] ] ) {
			assert.equal( el.layout[ key ].mode, 'center', `${ type } ${ key }` );
			// The offset from the center: the start plus half the size, less half the box.
			assert.ok( Math.abs( m.parseLen( el.layout[ key ].start, total ) + size / 2 - total / 2 ) < 0.01, `${ type } ${ key } offset is 0` );
		}
		const out = plain( m.resolve( el, design.page ) );
		assert.ok( Math.abs( out.x + out.w / 2 - 421 ) < 0.01, `${ type } is centered across` );
		assert.ok( Math.abs( out.y + out.h / 2 - 297.5 ) < 0.01, `${ type } is centered down` );
	}
} );

test( 'a text says no height on the vertical axis (Auto): its start centers the lines it has', () => {
	const el = plain( m.create( 'text', design ) );
	assert.equal( el.layout.v.size, undefined );
	assert.ok( el.layout.h.size );
} );

test( 'in a group the box is the group and the reference is the parent; in a row, a stack or a grid the flow places it, so it has no position', () => {
	const box = { ...design, page: { ...design.page, w: 300, h: 200, safe: 0 } };
	const inFree = plain( m.create( 'rect', box, undefined, { inGroup: true } ) );
	assert.equal( inFree.layout.ref, 'parent' );
	assert.deepEqual( plain( m.resolve( inFree, { w: 300, h: 200, safe: 0 } ) ), plain( { ...inFree, x: 90, y: 60, w: 120, h: 80 } ) );
	const inRow = plain( m.create( 'rect', box, undefined, { inGroup: true, flowed: true } ) );
	assert.equal( inRow.layout, undefined, 'the flow places it' );
	assert.equal( inRow.w, 120 );
	assert.equal( inRow.h, 80 );
} );

test( 'a line keeps its two ends and a group made to hold what is selected is free, with no layout (it is placed where the selection is)', () => {
	const line = plain( m.create( 'line', design ) );
	assert.equal( line.layout, undefined );
	assert.equal( line.x1, 321 );
	const bare = plain( m.create( 'group', design, undefined, { bare: true } ) );
	assert.equal( bare.layout, undefined );
	const group = plain( m.create( 'group', design ) );
	assert.equal( group.layout.h.mode, 'center', 'a group inserted from the inserter is centered too' );
} );
