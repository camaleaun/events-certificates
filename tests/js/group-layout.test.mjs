/**
 * The Layout of a row, a stack or a grid as the core's: Justification is the horizontal one and Alignment the vertical one, whatever the orientation
 * (src/editor/layout-roles.ts, docs/decisions/0085). Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as roles from './src/editor/layout-roles'; window.roles = roles;", resolveDir: root, loader: 'ts' }, bundle: true, write: false, format: 'iife', platform: 'browser' } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const r = sandbox.window.roles;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

test( 'a row justifies along it (horizontal) and aligns across it (vertical)', () => {
	assert.deepEqual( plain( r.layoutRoles( 'row' ) ), {
		justification: { key: 'justify', values: [ 'start', 'center', 'end', 'between' ] },
		alignment: { key: 'align', values: [ 'start', 'center', 'end', 'stretch' ] },
	} );
} );

test( 'a stack justifies across it (horizontal, what the file calls align) and aligns along it (vertical, what the file calls justify)', () => {
	assert.deepEqual( plain( r.layoutRoles( 'stack' ) ), {
		justification: { key: 'align', values: [ 'start', 'center', 'end', 'stretch' ] },
		alignment: { key: 'justify', values: [ 'start', 'center', 'end', 'between' ] },
	} );
} );

test( 'a grid only aligns, and a free group has neither', () => {
	assert.deepEqual( plain( r.layoutRoles( 'grid' ) ), { justification: null, alignment: { key: 'align', values: [ 'start', 'center', 'end', 'stretch' ] } } );
	assert.deepEqual( plain( r.layoutRoles( undefined ) ), { justification: null, alignment: null } );
} );

test( 'the orientation changes keep what the control says on the screen: the horizontal and the vertical choice swap their keys', () => {
	// Row (justify = horizontal, align = vertical) to a stack (align = horizontal, justify = vertical).
	assert.deepEqual( plain( r.orientationPatch( { arrange: 'row', justify: 'end', align: 'center' }, 'stack' ) ), plain( { arrange: 'stack', justify: 'center', align: 'end' } ) );
	assert.deepEqual( plain( r.orientationPatch( { arrange: 'stack', justify: 'end', align: 'center' }, 'row' ) ), plain( { arrange: 'row', justify: 'center', align: 'end' } ) );
	// What the other axis does not offer is left out: space between is no horizontal choice of a stack, stretch is no vertical choice of a stack.
	assert.deepEqual( plain( r.orientationPatch( { arrange: 'row', justify: 'between', align: 'stretch' }, 'stack' ) ), plain( { arrange: 'stack', justify: undefined, align: undefined } ) );
	assert.deepEqual( plain( r.orientationPatch( { arrange: 'stack', justify: 'between', align: 'stretch' }, 'row' ) ), plain( { arrange: 'row', justify: undefined, align: undefined } ) );
	assert.deepEqual( plain( r.orientationPatch( { arrange: 'row' }, 'stack' ) ), plain( { arrange: 'stack', justify: undefined, align: undefined } ) );
	assert.deepEqual( plain( r.orientationPatch( { arrange: 'row', justify: 'center' }, 'row' ) ), plain( { arrange: 'row', justify: 'center', align: undefined } ), 'the same orientation changes nothing' );
} );
