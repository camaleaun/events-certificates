/**
 * What the header says about saving (src/editor/save-state.ts), as the post editor's saved state does. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as saveState from './src/editor/save-state'; window.saveState = saveState;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const { savedState } = sandbox.window.saveState;

test( 'the state is Saving while it saves, Saved when nothing changed, and Unsaved changes when something did', () => {
	assert.equal( savedState( 'loading', false ), null );
	assert.equal( savedState( 'saving', false ), 'saving' );
	assert.equal( savedState( 'saved', false ), 'saved' );
	assert.equal( savedState( 'dirty', false ), 'unsaved' );
} );

test( 'Saved is kept for a moment after a save even if the design changed in that moment, as the post editor does', () => {
	assert.equal( savedState( 'dirty', true ), 'saved' );
	assert.equal( savedState( 'saved', true ), 'saved' );
	assert.equal( savedState( 'saving', true ), 'saving', 'a new save is on' );
} );

test( 'an error says nothing here: the Save button has its own message', () => {
	assert.equal( savedState( 'error', false ), null );
	assert.equal( savedState( 'error', true ), null );
} );
