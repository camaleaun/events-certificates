/**
 * What the View menu of the editor offers, from the languages, the Dark setting and the preview (src/editor/view-menu.ts, docs/decisions/0063). Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as v from './src/editor/view-menu'; window.v = v;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const v = sandbox.window.v;
const plain = ( x ) => JSON.parse( JSON.stringify( x ) );
const two = [ { locale: 'pt_BR', name: 'Português' }, { locale: 'en_US', name: 'English' } ];
const one = [ { locale: 'en_US', name: 'English' } ];
const menu = ( o ) => plain( v.viewMenu( { locales: two, siteLocale: 'pt_BR', darkEnabled: true, previewAvailable: true, screenViews: false, device: 'page', ...o } ) );

test( 'the four cases: several languages show the globe and their group; one language shows the View icon', () => {
	assert.deepEqual( menu( {} ), { show: true, icon: 'globe', groups: [ 'languages', 'dark', 'preview' ], previewDisabled: false } );
	assert.deepEqual( menu( { darkEnabled: false } ), { show: true, icon: 'globe', groups: [ 'languages', 'preview' ], previewDisabled: false } );
	assert.deepEqual( menu( { locales: one, siteLocale: 'en_US' } ), { show: true, icon: 'view', groups: [ 'dark', 'preview' ], previewDisabled: false } );
	assert.deepEqual( menu( { locales: one, siteLocale: 'en_US', darkEnabled: false } ), { show: false, icon: 'view', groups: [ 'preview' ], previewDisabled: false, button: true }, 'only a Preview: no menu, the plain Preview button' );
	assert.equal( menu( { locales: one, siteLocale: 'en_US', darkEnabled: false, previewAvailable: false } ).previewDisabled, true, 'the plain button is disabled until the preview is ready' );
} );

test( 'the preview is disabled until it is available, and the button is still there', () => {
	assert.equal( menu( { previewAvailable: false } ).previewDisabled, true );
	assert.equal( menu( { previewAvailable: false } ).show, true );
} );

test( 'the choice of what to do with only a Preview: hide the button, or keep it as it is, or show the menu', () => {
	const only = { locales: one, siteLocale: 'en_US', darkEnabled: false };
	assert.equal( menu( { ...only, whenOnlyPreview: 'menu' } ).show, true );
	assert.equal( menu( { ...only, whenOnlyPreview: 'hide' } ).show, false );
	assert.equal( menu( { ...only, whenOnlyPreview: 'hide' } ).button, undefined, 'hidden: no button at all' );
	assert.equal( menu( { ...only, whenOnlyPreview: 'button' } ).button, true, 'a plain Preview button' );
} );

test( 'the screen views (a development flag) come first and keep the button; the icon follows the device', () => {
	const m = menu( { screenViews: true, device: 'tablet', locales: one, siteLocale: 'en_US', darkEnabled: false } );
	assert.deepEqual( m.groups, [ 'devices', 'orientation', 'preview' ] );
	assert.equal( m.show, true );
	assert.equal( m.icon, 'tablet' );
	assert.equal( menu( { screenViews: true, device: 'page' } ).icon, 'globe', 'the globe wins when the device is the page' );
	assert.deepEqual( menu( { screenViews: true } ).groups, [ 'devices', 'orientation', 'languages', 'dark', 'preview' ] );
} );

test( 'the languages: the site language is first and the default; dash forms and duplicates are one', () => {
	const choices = plain( v.languageChoices( [ { locale: 'en_US', name: 'English' }, { locale: 'pt-BR', name: 'Português' }, { locale: 'pt_BR', name: 'Português (Brasil)' } ], 'pt_BR' ) );
	assert.deepEqual( choices, [ { value: 'pt_BR', label: 'Português', isDefault: true }, { value: 'en_US', label: 'English', isDefault: false } ] );
	assert.equal( v.viewMenu( { locales: [ { locale: 'pt-BR', name: 'a' }, { locale: 'pt_BR', name: 'b' } ], siteLocale: 'pt_BR', darkEnabled: true, previewAvailable: true, screenViews: false, device: 'page' } ).icon, 'view', 'one language once deduplicated' );
} );
