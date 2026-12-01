/**
 * The elements as the attributes of the block editor's blocks (src/editor/block-attrs.ts): the core reads `lock` ({ move, remove }) for the lock icon of a layer and for
 * what cannot be dragged or deleted, and `metadata.blockVisibility` for its hidden icon, so the element's own words are mapped to those, and back. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as m from './src/editor/block-attrs'; window.m = m;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const { toBlocks, toElements, ELEMENT_KEYS } = sandbox.window.m;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

const image = { id: 'a', type: 'image', x: 1, y: 2, w: 30, h: 40, name: 'Logo', locked: { move: true }, hidden: true, lock: 1.5 };

test( 'a locked element is the core\'s lock, a hidden one the core\'s block visibility, and a ratio is not called lock', () => {
	const [ block ] = toBlocks( [ image ] );
	assert.deepEqual( plain( block.attributes.lock ), { move: true }, 'the core reads lock.move' );
	assert.equal( block.attributes.ratioLock, 1.5, 'the kept ratio has a name of its own' );
	assert.equal( block.attributes.metadata.blockVisibility, false, 'the core shows its hidden icon for false' );
	assert.equal( block.attributes.metadata.name, 'Logo' );
	assert.equal( block.attributes.locked, undefined );
	assert.equal( block.attributes.hidden, undefined );
} );

test( 'a lock is never a number in the store (the core types it as an object)', () => {
	const [ block ] = toBlocks( [ { id: 'b', type: 'image', x: 0, y: 0, w: 1, h: 1, lock: 2 } ] );
	assert.equal( block.attributes.lock, undefined );
	assert.equal( block.attributes.ratioLock, 2 );
} );

test( 'an element is the same after a trip through the blocks', () => {
	const group = { id: 'g', type: 'group', x: 0, y: 0, w: 100, h: 100, locked: { move: true, remove: true }, children: [ image ] };
	const out = toElements( toBlocks( [ group ] ) );
	assert.deepEqual( plain( out ), plain( [ group ] ) );
} );

test( 'what the core writes comes back as the element\'s own words', () => {
	const blocks = toBlocks( [ { id: 'c', type: 'rect', x: 0, y: 0, w: 5, h: 5 } ] );
	blocks[ 0 ].attributes = { ...blocks[ 0 ].attributes, lock: { move: false, remove: true }, metadata: { blockVisibility: false } };
	const [ el ] = toElements( blocks );
	assert.deepEqual( plain( el.locked ), { remove: true }, 'only what is locked is written' );
	assert.equal( el.hidden, true );
	assert.equal( el.lock, undefined );
	const [ shown ] = toElements( [ { ...blocks[ 0 ], attributes: { ...blocks[ 0 ].attributes, lock: {}, metadata: {} } } ] );
	assert.equal( shown.locked, undefined );
	assert.equal( shown.hidden, undefined );
} );

test( 'the block attributes are the element keys the editor keeps when a block is copied', () => {
	assert.ok( ELEMENT_KEYS.includes( 'lock' ) );
	assert.ok( ELEMENT_KEYS.includes( 'ratioLock' ) );
	assert.ok( ! ELEMENT_KEYS.includes( 'locked' ) );
	assert.ok( ! ELEMENT_KEYS.includes( 'hidden' ) );
} );

test( 'where a block is hidden (the editor, the published content, both) goes through the blocks and back', () => {
	for ( const hidden of [ true, { edit: true }, { view: true } ] ) {
		const [ block ] = toBlocks( [ { id: 'h', type: 'rect', x: 0, y: 0, w: 5, h: 5, hidden } ] );
		assert.equal( block.attributes.metadata.blockVisibility, false, 'the List shows its icon for any place' );
		const [ back ] = toElements( [ block ] );
		assert.deepEqual( plain( back.hidden ), plain( hidden ) );
	}
	const [ shown ] = toBlocks( [ { id: 's', type: 'rect', x: 0, y: 0, w: 5, h: 5 } ] );
	assert.equal( shown.attributes.metadata, undefined );
	assert.equal( shown.attributes.visibility, undefined );
} );
