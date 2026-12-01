/**
 * The commands of the plugin's screens (src/admin-commands/commands.ts, docs/decisions/0064): where to go, a new template, the tabs of the settings, and a search of the templates. Run: npm run test:js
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
	stdin: { contents: "import * as c from './src/admin-commands/commands'; window.c = c;", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	write: false,
	plugins: [ { name: 'stub-i18n', setup( build ) {
		build.onResolve( { filter: /^@wordpress\/i18n$/ }, () => ( { path: 'i18n', namespace: 'stub' } ) );
		build.onLoad( { filter: /.*/, namespace: 'stub' }, () => ( { contents: 'export const __ = ( s ) => s; export const sprintf = ( s, ...a ) => a.reduce( ( t, v ) => t.replace( /%s/, v ), s );', loader: 'js' } ) );
	} } ],
} );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const c = sandbox.window.c;
const plain = ( x ) => JSON.parse( JSON.stringify( x ) );
const config = {
	urls: { certificates: '/c', events: '/e', templates: '/t', newTemplate: '/t?new', quick: '/q', export: '/x', import: '/i', settings: '/s' },
	tabs: [ { slug: 'features', label: 'Features', url: '/s&tab=features' }, { slug: 'tools', label: 'Tools', url: '/s&tab=tools' } ],
	templates: [ { id: 1, title: 'Basic', url: '/edit1' }, { id: 2, title: 'Volunteers', url: '/edit2' }, { id: 3, title: 'Meetup WordPress', url: '/edit3' } ],
};

test( 'where to go, a new template and a tab of the settings: each with the address it opens', () => {
	const list = plain( c.adminCommands( config ) );
	const by = Object.fromEntries( list.map( ( x ) => [ x.name, x ] ) );
	assert.equal( by[ 'evcert/admin-go-templates' ].label, 'Go to Templates' );
	assert.equal( by[ 'evcert/admin-go-templates' ].url, '/t' );
	assert.equal( by[ 'evcert/admin-new-template' ].label, 'New template' );
	assert.equal( by[ 'evcert/admin-new-template' ].url, '/t?new' );
	assert.equal( by[ 'evcert/admin-settings-tools' ].label, 'Settings: Tools' );
	assert.equal( by[ 'evcert/admin-settings-features' ].url, '/s&tab=features' );
	assert.equal( new Set( list.map( ( x ) => x.name ) ).size, list.length, 'every name once' );
} );

test( 'a place with no address has no command', () => {
	const list = plain( c.adminCommands( { ...config, urls: { certificates: '/c', templates: '/t', newTemplate: '', settings: '/s' } } ) );
	const names = list.map( ( x ) => x.name );
	assert.ok( ! names.includes( 'evcert/admin-go-events' ) );
	assert.ok( ! names.includes( 'evcert/admin-new-template' ) );
	assert.ok( names.includes( 'evcert/admin-go-certificates' ) );
} );

test( 'searching the templates: by any part of the name, accents and case aside; an empty search offers none', () => {
	const found = ( search ) => plain( c.templateCommands( config.templates, search ) ).map( ( x ) => x.label );
	assert.deepEqual( found( 'vol' ), [ 'Open template: Volunteers' ] );
	assert.deepEqual( found( 'WORDPRESS' ), [ 'Open template: Meetup WordPress' ] );
	// The palette gives the whole of what was typed, the words of the command too.
	assert.deepEqual( found( 'Open template: vol' ), [ 'Open template: Volunteers' ] );
	assert.deepEqual( found( 'open template' ), [ 'Open template: Basic', 'Open template: Volunteers', 'Open template: Meetup WordPress' ] );
	assert.deepEqual( found( '' ), [] );
	assert.deepEqual( found( 'zzz' ), [] );
	assert.deepEqual( plain( c.templateCommands( [ { id: 9, title: 'Café', url: '/c9' } ], 'cafe' ) ).map( ( x ) => x.url ), [ '/c9' ] );
} );
