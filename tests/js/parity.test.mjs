/**
 * The manifest of what a person does and which palette command does it (docs/parity.json, docs/decisions/0064): the commands it names exist, every command of the editor and of the screens is in it, every
 * element of the inserter has its Add, and the docs page is what bin/parity.mjs makes from it. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { MANIFEST, PAGE, render } from '../../bin/parity.mjs';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const stub = { name: 'stub-i18n', setup( build ) {
	build.onResolve( { filter: /^@wordpress\/i18n$/ }, () => ( { path: 'i18n', namespace: 'stub' } ) );
	build.onLoad( { filter: /.*/, namespace: 'stub' }, () => ( { contents: 'export const __ = ( s ) => s; export const sprintf = ( s, ...a ) => a.reduce( ( t, v ) => t.replace( /%s/, v ), s );', loader: 'js' } ) );
} };
const built = await esbuild.build( {
	absWorkingDir: root,
	stdin: { contents: "import * as c from './src/editor/commands'; import * as i from './src/editor/inserter-items'; import * as a from './src/admin-commands/commands'; window.m = { c, i, a };", resolveDir: root, loader: 'ts' },
	bundle: true, format: 'iife', write: false, plugins: [ stub ],
} );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const { c, i, a } = sandbox.window.m;
const plain = ( x ) => JSON.parse( JSON.stringify( x ) );
const manifest = JSON.parse( readFileSync( MANIFEST, 'utf8' ) );

// Everything the editor and the screens can offer at once: dark on, the declaration on, several languages, something selected.
const editor = plain( c.editorCommands( {
	status: 'dirty', canUndo: true, canRedo: true, panel: null, settingsOpen: false, side: 'front', declaration: true, darkEnabled: true, dark: false,
	languages: [ { value: 'en_US', label: 'English', isDefault: true }, { value: 'pt_BR', label: 'Português', isDefault: false } ], language: 'en_US',
	selection: { ids: [ 'a', 'b' ], allLocked: false, allHidden: false, oneGroup: false, canDelete: true }, elementCount: 3,
	hasUrl: { templates: true, certificates: true, events: true, quick: true, settings: true },
} ) ).map( ( x ) => x.name );
const admin = plain( a.adminCommands( {
	urls: { certificates: '/c', events: '/e', templates: '/t', newTemplate: '/n', quick: '/q', export: '/x', import: '/i', settings: '/s' },
	tabs: [ 'features', 'certificates', 'verification', 'declaration', 'data', 'tools' ].map( ( slug ) => ( { slug, label: slug, url: '/s' } ) ),
	templates: [],
} ) ).map( ( x ) => x.name );
const named = manifest.actions.flatMap( ( row ) => [ row.command, ...( row.alsoCommands || [] ) ] ).filter( Boolean );
const matches = ( pattern, name ) => ( pattern.endsWith( '*' ) ? name.startsWith( pattern.slice( 0, -1 ) ) : pattern === name );

test( 'every command the manifest names exists', () => {
	const all = [ ...editor, ...admin ];
	for ( const command of named ) {
		assert.ok( all.some( ( name ) => matches( command, name ) ), `${ command } is not a command of the editor or of the screens.` );
	}
} );

test( 'every command of the editor and of the screens is in the manifest', () => {
	for ( const name of [ ...editor, ...admin ] ) {
		assert.ok( named.some( ( command ) => matches( command, name ) ), `${ name } is not in docs/parity.json: say which action of the interface it does.` );
	}
} );

test( 'every element of the inserter has its Add command in the manifest', () => {
	for ( const item of plain( i.insertItems() ) ) {
		assert.ok( named.includes( `evcert/editor-add-${ item.type }` ), `Add ${ item.title } is not in docs/parity.json.` );
	}
} );

test( 'an action with no ability says why', () => {
	for ( const row of manifest.actions ) {
		if ( ! row.ability ) {
			assert.ok( row.note, `${ row.action } has no ability and no note.` );
		}
	}
} );

test( 'the page of the docs is what the manifest makes (run: node bin/parity.mjs)', () => {
	assert.equal( readFileSync( PAGE, 'utf8' ), render( manifest ) );
} );
