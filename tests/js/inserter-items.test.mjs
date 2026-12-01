/**
 * What the inserter offers (src/editor/inserter-items.ts): the logo block is called Logo, as the core's Site Logo is. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as i from './src/editor/inserter-items'; window.i = i;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );

test( 'the logo block is called Logo, and Blocks is what the inserter and the colors call them', () => {
	const items = sandbox.window.i.insertItems();
	assert.equal( items.find( ( item ) => item.type === 'logo' ).title, 'Logo' );
	assert.ok( ! items.some( ( item ) => /community/i.test( item.title ) ) );
} );
