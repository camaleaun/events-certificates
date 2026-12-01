/**
 * The name and the label of a group follow its layout (src/editor/group-name.ts, docs/decisions/0061): Group, Row, Stack, Grid; a group the owner renamed keeps its name. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as names from './src/editor/group-name'; window.names = names;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const n = sandbox.window.names;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
// The admin in another language: the stock names are translated.
const tr = ( s ) => ( { Group: 'Grupo', Row: 'Linha', Stack: 'Pilha', Grid: 'Grade' } )[ s ] ?? s;

test( 'a group is named by its layout', () => {
	assert.deepEqual( [ undefined, 'row', 'stack', 'grid' ].map( ( a ) => n.layoutName( a ) ), [ 'Group', 'Row', 'Stack', 'Grid' ] );
} );

test( 'switching the layout of a group takes off the name it had by default (in English or translated) and keeps one the owner wrote', () => {
	const patch = ( name, from, to ) => n.withLayout( { name, arrange: from }, to, tr );
	assert.equal( patch( undefined, undefined, 'row' ).arrange, 'row' );
	assert.ok( 'name' in patch( undefined, undefined, 'row' ) && patch( undefined, undefined, 'row' ).name === undefined, 'no name: stays with none' );
	assert.ok( 'name' in patch( 'Group', undefined, 'row' ), 'named by default: the name goes' );
	assert.ok( 'name' in patch( 'Grupo', undefined, 'row' ), 'the default in the admin\'s language goes too' );
	assert.ok( 'name' in patch( 'Row', 'row', 'grid' ), 'a Row that is called Row' );
	assert.ok( 'name' in patch( 'Linha', 'row', 'grid' ), 'translated' );
	assert.equal( 'name' in patch( 'Linha', undefined, 'grid' ), false, 'a Group called Row is a name the owner wrote: it stays' );
	assert.equal( 'name' in patch( 'Header', undefined, 'stack' ), false );
	assert.equal( 'name' in patch( 'Header', 'row', undefined ), false );
	assert.equal( patch( 'Header', 'row', undefined ).arrange, undefined, 'back to a plain group' );
} );

test( 'the label of a group is its name, or the default of its layout; both in the admin\'s language', () => {
	assert.equal( n.groupLabel( { arrange: 'row' }, tr ), 'Linha' );
	assert.equal( n.groupLabel( {}, tr ), 'Grupo' );
	assert.equal( n.groupLabel( { arrange: 'grid', name: 'Header' }, tr ), 'Header' );
	assert.equal( n.groupLabel( { arrange: 'stack', name: 'Group' }, tr ), 'Grupo', 'a name is shown as it is translated' );
	assert.equal( n.groupLabel( { arrange: 'grid' }, ( s ) => s ), 'Grid' );
} );

test( 'groups saved with the name Group (they were all made with it) lose it when they are read, and the ones with a name of their own keep it', () => {
	const tree = [
		{ id: 'a', type: 'group', name: 'Group', arrange: 'row', children: [ { id: 'a-1', type: 'group', name: 'Grupo', children: [ { id: 'a-1-1', type: 'rect' } ] }, { id: 'a-2', type: 'group', name: 'Header', arrange: 'stack', children: [] } ] },
		{ id: 'b', type: 'group', name: 'Row', arrange: 'row', children: [] },
		{ id: 'c', type: 'text', name: 'Group' },
		{ id: 'd', type: 'verification', name: 'Verification', arrange: 'row' },
	];
	const out = plain( n.unnameDefaults( tree, tr ) );
	assert.equal( 'name' in out[ 0 ], false );
	assert.equal( 'name' in out[ 0 ].children[ 0 ], false, 'a level down' );
	assert.equal( out[ 0 ].children[ 1 ].name, 'Header' );
	assert.equal( 'name' in out[ 1 ], false, 'a Row called Row' );
	assert.equal( out[ 2 ].name, 'Group', 'only a group' );
	assert.equal( out[ 3 ].name, 'Verification' );
	assert.equal( out[ 0 ].children[ 0 ].children[ 0 ].id, 'a-1-1' );
} );
