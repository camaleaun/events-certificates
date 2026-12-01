/**
 * The commands of the editor's palette, from the state of the editor (src/editor/commands.ts, docs/decisions/0064): which exist, what they are called (as the UI calls them) and when they can be used. Run: npm run test:js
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
	stdin: { contents: "import * as c from './src/editor/commands'; import * as i from './src/editor/inserter-items'; window.c = c; window.i = i;", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	write: false,
	plugins: [ { name: 'stub-i18n', setup( build ) {
		build.onResolve( { filter: /^@wordpress\/i18n$/ }, () => ( { path: 'i18n', namespace: 'stub' } ) );
		build.onLoad( { filter: /.*/, namespace: 'stub' }, () => ( { contents: 'export const __ = ( s ) => s; export const sprintf = ( s, ...a ) => a.reduce( ( t, v ) => t.replace( /%s|%d/, v ), s );', loader: 'js' } ) );
	} } ],
} );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const { c, i } = sandbox.window;
const plain = ( x ) => JSON.parse( JSON.stringify( x ) );

const state = ( over = {} ) => ( {
	status: 'saved', canUndo: false, canRedo: false, panel: null, settingsOpen: false, side: 'front', declaration: false,
	darkEnabled: false, dark: false, languages: [], language: 'en_US',
	selection: { ids: [], allLocked: false, allHidden: false, oneGroup: false, canDelete: false }, elementCount: 3, hasUrl: { templates: true, certificates: true, events: true, quick: true, settings: true },
	...over,
} );
const by = ( list ) => Object.fromEntries( plain( list ).map( ( cmd ) => [ cmd.name, cmd ] ) );

test( 'the commands of the editor have their own names, every one different', () => {
	const list = plain( c.editorCommands( state() ) );
	const names = list.map( ( cmd ) => cmd.name );
	assert.equal( new Set( names ).size, names.length );
	assert.ok( names.every( ( n ) => n.startsWith( 'evcert/editor-' ) ) );
	for ( const must of [ 'save', 'undo', 'redo', 'add', 'layers', 'sidebar', 'tab-design', 'tab-block', 'preview', 'fit-horizontal', 'zoom-in', 'zoom-out', 'zoom-100', 'select-all', 'export', 'import', 'clear', 'restore', 'go-templates', 'go-settings' ] ) {
		assert.ok( names.includes( `evcert/editor-${ must }` ), must );
	}
} );

test( 'there is an Add command for every element the inserter offers, with the inserter\'s names', () => {
	const cmds = by( c.editorCommands( state() ) );
	for ( const item of plain( i.insertItems() ) ) {
		const cmd = cmds[ `evcert/editor-add-${ item.type }` ];
		assert.ok( cmd, item.type );
		assert.equal( cmd.label, `Add ${ item.title }` );
		assert.deepEqual( cmd.action, { do: 'insert', type: item.type } );
	}
} );

test( 'the labels are the UI\'s: the List, the View menu\'s language and Dark mode', () => {
	let cmds = by( c.editorCommands( state( { panel: null } ) ) );
	assert.equal( cmds[ 'evcert/editor-layers' ].label, 'Open List View' );
	cmds = by( c.editorCommands( state( { panel: 'layers' } ) ) );
	assert.equal( cmds[ 'evcert/editor-layers' ].label, 'Close List View' );
	// Dark mode only when Settings offers it, and says what choosing it does.
	assert.equal( by( c.editorCommands( state( { darkEnabled: false } ) ) )[ 'evcert/editor-dark' ], undefined );
	assert.equal( by( c.editorCommands( state( { darkEnabled: true } ) ) )[ 'evcert/editor-dark' ].label, 'Switch to dark colors' );
	assert.equal( by( c.editorCommands( state( { darkEnabled: true, dark: true } ) ) )[ 'evcert/editor-dark' ].label, 'Switch to light colors' );
	assert.equal( by( c.editorCommands( state() ) )[ 'evcert/editor-mode' ], undefined, 'the old name is gone' );
} );

test( 'a language command for each language but the current one, only when there is more than one', () => {
	assert.equal( plain( c.editorCommands( state() ) ).filter( ( x ) => x.name.startsWith( 'evcert/editor-language-' ) ).length, 0 );
	const langs = [ { value: 'en_US', label: 'English', isDefault: true }, { value: 'pt_BR', label: 'Português', isDefault: false }, { value: 'es_ES', label: 'Español', isDefault: false } ];
	const cmds = by( c.editorCommands( state( { languages: langs, language: 'en_US' } ) ) );
	assert.deepEqual( Object.keys( cmds ).filter( ( n ) => n.startsWith( 'evcert/editor-language-' ) ).sort(), [ 'evcert/editor-language-es_ES', 'evcert/editor-language-pt_BR' ] );
	assert.equal( cmds[ 'evcert/editor-language-pt_BR' ].label, 'Edit the texts in Português' );
	assert.deepEqual( cmds[ 'evcert/editor-language-pt_BR' ].action, { do: 'language', language: 'pt_BR' } );
} );

test( 'save, undo and redo can be used only when there is something to do', () => {
	let cmds = by( c.editorCommands( state() ) );
	assert.equal( cmds[ 'evcert/editor-save' ].disabled, true );
	assert.equal( cmds[ 'evcert/editor-undo' ].disabled, true );
	cmds = by( c.editorCommands( state( { status: 'dirty', canUndo: true, canRedo: true } ) ) );
	assert.equal( cmds[ 'evcert/editor-save' ].disabled, false );
	assert.equal( cmds[ 'evcert/editor-undo' ].disabled, false );
	assert.equal( cmds[ 'evcert/editor-redo' ].disabled, false );
	assert.equal( by( c.editorCommands( state( { status: 'error' } ) ) )[ 'evcert/editor-save' ].disabled, false, 'a failed save can be tried again' );
} );

test( 'the commands on the selection need one: group, lock, hide, align, order, duplicate, delete', () => {
	const none = by( c.editorCommands( state() ) );
	for ( const n of [ 'duplicate', 'delete', 'group', 'lock', 'hide', 'front', 'back', 'forward', 'backward', 'tab-block' ] ) {
		assert.equal( none[ `evcert/editor-${ n }` ].disabled, true, `${ n } with nothing selected` );
	}
	const one = by( c.editorCommands( state( { selection: { ids: [ 'a' ], allLocked: false, allHidden: false, oneGroup: false, canDelete: true } } ) ) );
	assert.equal( one[ 'evcert/editor-delete' ].disabled, false );
	assert.equal( one[ 'evcert/editor-group' ].disabled, false );
	assert.equal( one[ 'evcert/editor-align-left' ].disabled, true, 'aligning needs two or more' );
	assert.equal( one[ 'evcert/editor-ungroup' ].disabled, true, 'only a group can be ungrouped' );
	assert.equal( one[ 'evcert/editor-lock' ].label, 'Lock' );
	const two = by( c.editorCommands( state( { selection: { ids: [ 'a', 'b' ], allLocked: true, allHidden: true, oneGroup: false, canDelete: false } } ) ) );
	assert.equal( two[ 'evcert-editor-align-left'.replace( '-editor-', '/editor-' ) ].disabled, false );
	assert.equal( two[ 'evcert/editor-lock' ].label, 'Unlock', 'all locked: unlock' );
	assert.equal( two[ 'evcert/editor-hide' ].label, 'Show', 'all hidden: show' );
	assert.equal( two[ 'evcert/editor-delete' ].disabled, true, 'only what is required is selected' );
	const group = by( c.editorCommands( state( { selection: { ids: [ 'g' ], allLocked: false, allHidden: false, oneGroup: true, canDelete: true } } ) ) );
	assert.equal( group[ 'evcert/editor-ungroup' ].disabled, false );
	assert.deepEqual( one[ 'evcert/editor-front' ].action, { do: 'order', to: 'top' } );
	assert.deepEqual( two[ 'evcert/editor-align-middle' ].action, { do: 'align', side: 'middle' } );
	assert.equal( one[ 'evcert/editor-front' ].label, 'Bring to front' );
	assert.equal( one[ 'evcert/editor-back' ].label, 'Send to back' );
} );

test( 'the declaration is offered only when it is on; the go-to commands only with an address', () => {
	assert.equal( by( c.editorCommands( state() ) )[ 'evcert/editor-side' ], undefined );
	assert.equal( by( c.editorCommands( state( { declaration: true } ) ) )[ 'evcert/editor-side' ].label, 'Show the declaration' );
	assert.equal( by( c.editorCommands( state( { declaration: true, side: 'back' } ) ) )[ 'evcert/editor-side' ].label, 'Show the certificate' );
	assert.equal( by( c.editorCommands( state( { hasUrl: { templates: true, certificates: false, events: false, quick: false, settings: false } } ) ) )[ 'evcert/editor-go-events' ].disabled, true );
} );

test( 'Rename and Add before / after, as the post editor\'s block commands: one block selected', () => {
	const none = by( c.editorCommands( state() ) );
	const one = by( c.editorCommands( state( { selection: { ids: [ 'a' ], allLocked: false, allHidden: false, oneGroup: false, canDelete: true } } ) ) );
	const two = by( c.editorCommands( state( { selection: { ids: [ 'a', 'b' ], allLocked: false, allHidden: false, oneGroup: false, canDelete: true } } ) ) );
	for ( const n of [ 'rename', 'add-before', 'add-after' ] ) {
		assert.equal( none[ `evcert/editor-${ n }` ].disabled, true, `${ n } with nothing selected` );
		assert.equal( two[ `evcert/editor-${ n }` ].disabled, true, `${ n } with two selected` );
		assert.equal( one[ `evcert/editor-${ n }` ].disabled, false, `${ n } with one selected` );
	}
	assert.equal( one[ 'evcert/editor-rename' ].label, 'Rename' );
	assert.deepEqual( one[ 'evcert/editor-rename' ].action, { do: 'rename' } );
	assert.deepEqual( one[ 'evcert/editor-add-before' ].action, { do: 'add-beside', where: 'before' } );
	assert.deepEqual( one[ 'evcert/editor-add-after' ].action, { do: 'add-beside', where: 'after' } );
	assert.equal( one[ 'evcert/editor-add-before' ].label, 'Add before' );
} );

test( 'Rename template: always there, apart from Rename of a block (one block selected)', () => {
	const none = by( c.editorCommands( state() ) );
	const one = by( c.editorCommands( state( { selection: { ids: [ 'a' ], allLocked: false, allHidden: false, oneGroup: false, canDelete: true } } ) ) );
	for ( const cmds of [ none, one ] ) {
		assert.equal( cmds[ 'evcert/editor-rename-template' ].label, 'Rename template' );
		assert.deepEqual( cmds[ 'evcert/editor-rename-template' ].action, { do: 'rename-template' } );
		assert.equal( cmds[ 'evcert/editor-rename-template' ].disabled, false );
	}
	assert.equal( none[ 'evcert/editor-rename' ].disabled, true, 'the block one still waits for a block' );
} );
