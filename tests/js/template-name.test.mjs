/**
 * The name of a template as the card and the top bar say it, and what the Rename dialog makes of what was typed (src/editor/template-name.ts, docs/decisions/0104). Run: npm run test:js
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
	stdin: { contents: "import * as n from './src/editor/template-name'; window.n = n;", resolveDir: root, loader: 'ts' },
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
const n = sandbox.window.n;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

test( 'a template with no name, or only spaces, is the Certificate; a name is shown trimmed', () => {
	assert.equal( n.templateTitle( '' ), 'Certificate' );
	assert.equal( n.templateTitle( '   ' ), 'Certificate' );
	assert.equal( n.templateTitle( ' Basic ' ), 'Basic' );
	assert.equal( n.templateTitle( undefined ), 'Certificate' );
} );

test( 'the Rename dialog keeps what was typed, trimmed; it changed only when that is not the name it has; an empty name is allowed', () => {
	assert.deepEqual( plain( n.renamedTitle( 'Basic', 'Basic' ) ), { title: 'Basic', changed: false } );
	assert.deepEqual( plain( n.renamedTitle( '  Basic  ', 'Basic' ) ), { title: 'Basic', changed: false } );
	assert.deepEqual( plain( n.renamedTitle( 'Meetup', 'Basic' ) ), { title: 'Meetup', changed: true } );
	assert.deepEqual( plain( n.renamedTitle( '', 'Basic' ) ), { title: '', changed: true } );
	assert.deepEqual( plain( n.renamedTitle( '   ', '' ) ), { title: '', changed: false } );
	assert.deepEqual( plain( n.renamedTitle( 'Certificate', '' ) ), { title: 'Certificate', changed: true }, 'the word is a name when typed, not "none"' );
} );
