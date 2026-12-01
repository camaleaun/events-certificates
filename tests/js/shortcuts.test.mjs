/**
 * The keyboard shortcuts of the editor's header, as the post editor has them (src/editor/shortcuts.ts). Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as s from './src/editor/shortcuts'; window.s = s;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const s = sandbox.window.s;
const key = ( over ) => ( { key: '', code: '', metaKey: false, ctrlKey: false, shiftKey: false, altKey: false, ...over } );

test( 'isMac reads the platform', () => {
	assert.equal( s.isMac( 'MacIntel' ), true );
	assert.equal( s.isMac( 'iPhone' ), true );
	assert.equal( s.isMac( 'Win32' ), false );
	assert.equal( s.isMac( 'Linux x86_64' ), false );
} );

test( 'display shows the shortcuts as the core does', () => {
	const mac = s.display( true );
	assert.equal( mac.primary( 'z' ), '⌘Z' );
	assert.equal( mac.primaryShift( 'z' ), '⇧⌘Z' );
	assert.equal( mac.primaryShift( ',' ), '⇧⌘,' );
	assert.equal( mac.access( 'o' ), '⌃⌥O' );
	const other = s.display( false );
	assert.equal( other.primary( 'z' ), 'Ctrl+Z' );
	assert.equal( other.primaryShift( 'z' ), 'Ctrl+Shift+Z' );
	assert.equal( other.primaryShift( ',' ), 'Ctrl+Shift+,' );
	assert.equal( other.access( 'o' ), 'Shift+Alt+O' );
	assert.equal( other.primary( '-' ), 'Ctrl+-' );
} );

test( 'redo is Shift+Cmd+Z on a Mac and Ctrl+Y elsewhere', () => {
	assert.equal( s.redoShortcut( true ), '⇧⌘Z' );
	assert.equal( s.redoShortcut( false ), 'Ctrl+Y' );
} );

test( 'headerKey: undo, redo, save and the settings', () => {
	assert.equal( s.headerKey( key( { key: 'z', code: 'KeyZ', metaKey: true } ), true ), 'undo' );
	assert.equal( s.headerKey( key( { key: 'z', code: 'KeyZ', ctrlKey: true } ), false ), 'undo' );
	assert.equal( s.headerKey( key( { key: 'Z', code: 'KeyZ', metaKey: true, shiftKey: true } ), true ), 'redo' );
	assert.equal( s.headerKey( key( { key: 's', code: 'KeyS', ctrlKey: true } ), false ), 'save' );
	assert.equal( s.headerKey( key( { key: '<', code: 'Comma', metaKey: true, shiftKey: true } ), true ), 'toggle-settings' );
	assert.equal( s.headerKey( key( { key: 'a', code: 'KeyA' } ), false ), null );
} );

test( 'headerKey: Ctrl+Y is redo only outside a Mac', () => {
	assert.equal( s.headerKey( key( { key: 'y', code: 'KeyY', ctrlKey: true } ), false ), 'redo' );
	assert.equal( s.headerKey( key( { key: 'y', code: 'KeyY', ctrlKey: true } ), true ), null );
	assert.equal( s.headerKey( key( { key: 'y', code: 'KeyY', metaKey: true } ), true ), null );
} );

test( 'headerKey: the List shortcut', () => {
	// On a Mac it is Ctrl+Option+O; Option+O types "ø", so the code is what counts.
	assert.equal( s.headerKey( key( { key: 'ø', code: 'KeyO', ctrlKey: true, altKey: true } ), true ), 'toggle-list' );
	assert.equal( s.headerKey( key( { key: 'ø', code: 'KeyO', altKey: true } ), true ), null );
	assert.equal( s.headerKey( key( { key: 'O', code: 'KeyO', shiftKey: true, altKey: true } ), false ), 'toggle-list' );
	// Ctrl+Alt is AltGr on Windows: AltGr+O types a letter on some layouts.
	assert.equal( s.headerKey( key( { key: 'ó', code: 'KeyO', ctrlKey: true, altKey: true } ), false ), null );
	assert.equal( s.headerKey( key( { key: 'o', code: 'KeyO' } ), false ), null );
} );

test( 'primaryAlt is Option + Cmd on a Mac and Ctrl + Alt elsewhere', () => {
	assert.equal( s.display( true ).primaryAlt( 't' ), '⌥⌘T' );
	assert.equal( s.display( false ).primaryAlt( 't' ), 'Ctrl+Alt+T' );
} );

test( 'blockKey: the shortcuts of a block, as the post editor has them', () => {
	const mac = ( over ) => s.blockKey( key( over ), true );
	const win = ( over ) => s.blockKey( key( over ), false );
	// Duplicate: Shift + Cmd/Ctrl + D (Cmd + D alone is the browser\'s bookmark).
	assert.equal( mac( { key: 'd', code: 'KeyD', metaKey: true, shiftKey: true } ), 'duplicate' );
	assert.equal( win( { key: 'D', code: 'KeyD', ctrlKey: true, shiftKey: true } ), 'duplicate' );
	assert.equal( mac( { key: 'd', code: 'KeyD', metaKey: true } ), null, 'Cmd + D is not Duplicate' );
	// Hide / Show: Shift + Cmd/Ctrl + H.
	assert.equal( mac( { key: 'h', code: 'KeyH', metaKey: true, shiftKey: true } ), 'toggle-visibility' );
	assert.equal( win( { key: 'H', code: 'KeyH', ctrlKey: true, shiftKey: true } ), 'toggle-visibility' );
	// Insert before / after, Rename: Option + Cmd (Ctrl + Alt) + T / Y / R, by the key's code (Option types other characters on a Mac).
	assert.equal( mac( { key: '†', code: 'KeyT', metaKey: true, altKey: true } ), 'insert-before' );
	assert.equal( mac( { key: '¥', code: 'KeyY', metaKey: true, altKey: true } ), 'insert-after' );
	assert.equal( mac( { key: '®', code: 'KeyR', metaKey: true, altKey: true } ), 'rename' );
	assert.equal( win( { key: 't', code: 'KeyT', ctrlKey: true, altKey: true } ), 'insert-before' );
	// Remove: Ctrl + Option + Z on a Mac, Shift + Alt + Z elsewhere (the core\'s "access").
	assert.equal( mac( { key: 'Ω', code: 'KeyZ', ctrlKey: true, altKey: true } ), 'remove' );
	assert.equal( win( { key: 'Z', code: 'KeyZ', shiftKey: true, altKey: true } ), 'remove' );
	assert.equal( mac( { key: 'z', code: 'KeyZ', metaKey: true } ), null, 'undo is the header\'s' );
	// Group and Ungroup.
	assert.equal( mac( { key: 'g', code: 'KeyG', metaKey: true } ), 'group' );
	assert.equal( mac( { key: 'g', code: 'KeyG', metaKey: true, shiftKey: true } ), 'ungroup' );
	assert.equal( win( { key: 'g', code: 'KeyG', ctrlKey: true } ), 'group' );
	// Plain keys and other combinations mean nothing here.
	assert.equal( mac( { key: 'd', code: 'KeyD' } ), null );
	assert.equal( mac( { key: 'h', code: 'KeyH', metaKey: true, shiftKey: true, altKey: true } ), null );
} );
