/**
 * A box that changes size (the page, a group) re-places what is anchored in it by the mode: a center offset and a distance from the end stay (docs/decisions/0092). Run: npm run test:js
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
	stdin: { contents: "import * as tree from './src/editor/tree'; window.tree = tree;", resolveDir: root, loader: 'ts' },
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
const t = sandbox.window.tree;

const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const rect = ( id, layout, extra = {} ) => ( { id, type: 'rect', x: 0, y: 0, w: 1, h: 1, layout, ...extra } );
const axis = ( mode, start, size ) => ( { mode, start, size } );
const parent = ( h, v ) => ( { ref: 'parent', h, v } );

test( 'what is in a group keeps the offset of its mode when the group changes size: centered stays centered, from the end stays at the end, from the start stays', () => {
	const children = [
		rect( 'c', parent( axis( 'center', '100px', '100px' ), axis( 'center', '50px', '100px' ) ) ),
		rect( 'e', parent( axis( 'end', '170px', '100px' ), axis( 'end', '90px', '10px' ) ) ),
		rect( 's', parent( axis( 'start', '20px', '50px' ), axis( 'start', '20px', '50px' ) ) ),
	];
	const out = plain( t.reanchorChildren( children, { w: 300, h: 200 }, { w: 500, h: 260 } ) );
	assert.deepEqual( out[ 0 ].layout.h, axis( 'center', '200px', '100px' ), 'centered: the start moves by half the growth' );
	assert.deepEqual( out[ 0 ].layout.v, axis( 'center', '80px', '100px' ) );
	assert.deepEqual( out[ 1 ].layout.h, axis( 'end', '370px', '100px' ), 'from the end: 30 px from the end stays 30' );
	assert.deepEqual( out[ 1 ].layout.v, axis( 'end', '150px', '10px' ) );
	assert.deepEqual( out[ 2 ].layout, children[ 2 ].layout, 'from the start: nothing changes' );
} );

test( 'a size in % follows the box by itself and an inset is written again; the center offset is kept through them', () => {
	const inset = axis( 'inset', '16px', 'calc(100% - 32px)' );
	const children = [
		rect( 'i', parent( inset, inset ) ),
		rect( 'p', parent( axis( 'center', '75px', '50%' ), axis( 'start', '0px', '10px' ) ) ),
	];
	const out = plain( t.reanchorChildren( children, { w: 300, h: 200 }, { w: 500, h: 200 } ) );
	assert.deepEqual( out[ 0 ].layout.h, axis( 'inset', '16px', '468px' ), 'an inset keeps its distance and its size in px is written again' );
	// 50% of 300 is 150, centered: start 75. In 500 it is 250 wide, centered: start 125.
	assert.deepEqual( out[ 1 ].layout.h, axis( 'center', '125px', '50%' ) );
} );

test( 'what is not anchored to the group, and what a row, a stack or a grid places, is left as it is', () => {
	const onPage = rect( 'p', { ref: 'page', h: axis( 'center', '100px', '100px' ), v: axis( 'start', '0px', '10px' ) } );
	const box = rect( 'b', undefined, { x: 5, y: 5, w: 10, h: 10, layout: undefined } );
	assert.deepEqual( plain( t.reanchorChildren( [ onPage, box ], { w: 300, h: 200 }, { w: 500, h: 260 } ) ), plain( [ onPage, box ] ) );
} );

test( 'a group inside a group keeps its own offset and what is in it follows its own size', () => {
	const inner = { id: 'g', type: 'group', x: 0, y: 0, w: 1, h: 1, layout: parent( axis( 'center', '50px', '200px' ), axis( 'start', '10px', '100px' ) ), children: [ rect( 'k', parent( axis( 'center', '50px', '100px' ), axis( 'start', '0px', '10px' ) ) ) ] };
	const [ g ] = plain( t.reanchorChildren( [ inner ], { w: 300, h: 200 }, { w: 500, h: 200 } ) );
	assert.deepEqual( g.layout.h, axis( 'center', '150px', '200px' ), 'the inner group stays centered' );
	assert.deepEqual( g.children[ 0 ].layout.h, axis( 'center', '50px', '100px' ), 'its size is the same, so what is in it does not move' );
} );

test( 'a page that changes size (A4 to Letter, orientation, the safe margin) re-places what is measured from it', () => {
	const els = [
		rect( 'c', { ref: 'page', h: axis( 'center', '371px', '100px' ), v: axis( 'center', '247.5px', '100px' ) } ),
		rect( 's', { ref: 'safe', h: axis( 'end', '658px', '100px' ), v: axis( 'start', '0px', '10px' ) } ),
	];
	const oldPage = { w: 842, h: 595, safe: 28 };
	const newPage = { w: 792, h: 612, safe: 40 };
	const out = plain( t.reanchorTree( els, oldPage, newPage ) );
	assert.deepEqual( out[ 0 ].layout.h, axis( 'center', '346px', '100px' ), '(792 - 100) / 2' );
	assert.deepEqual( out[ 0 ].layout.v, axis( 'center', '256px', '100px' ), '(612 - 100) / 2' );
	// Safe: the box was 786 wide, 28 px from its end (start 658); it is 712 wide now, so the start is 712 - 28 - 100 = 584.
	assert.deepEqual( out[ 1 ].layout.h, axis( 'end', '584px', '100px' ) );
	assert.deepEqual( plain( t.reanchorTree( els, oldPage, oldPage ) ), plain( els ), 'the same page changes nothing' );
} );

test( 'a group measured from a page that changes size has what is in it follow the group\'s new size', () => {
	const group = { id: 'g', type: 'group', x: 0, y: 0, w: 1, h: 1, layout: { ref: 'page', h: axis( 'inset', '16px', 'calc(100% - 32px)' ), v: axis( 'start', '0px', '100px' ) }, children: [ rect( 'k', parent( axis( 'center', '355px', '100px' ), axis( 'start', '0px', '10px' ) ) ) ] };
	const [ g ] = plain( t.reanchorTree( [ group ], { w: 842, h: 595, safe: 0 }, { w: 792, h: 595, safe: 0 } ) );
	assert.deepEqual( g.layout.h, axis( 'inset', '16px', '760px' ) );
	// The group was 810 wide and is 760: the child, 100 wide, is centered: start 330.
	assert.deepEqual( g.children[ 0 ].layout.h, axis( 'center', '330px', '100px' ) );
} );
