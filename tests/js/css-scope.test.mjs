// The stylesheets the plugin loads outside its own pages (the signer panel in the organizer's block editor, the screens shared
// with WordPress) only reach the plugin's own markup: every selector names an evcert class (the plugin review, Guideline 11).
// verify.css is the certificate page, a page of its own, and is left out.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL( '../../', import.meta.url ).pathname;

/** Splits a selector list on its top-level commas (not the ones inside :is(), :not(), :where()). */
function selectors( list ) {
	const out = [];
	let depth = 0;
	let current = '';
	for ( const char of list ) {
		depth += char === '(' ? 1 : char === ')' ? -1 : 0;
		if ( char === ',' && depth === 0 ) {
			out.push( current.trim() );
			current = '';
			continue;
		}
		current += char;
	}
	return [ ...out, current.trim() ].filter( Boolean );
}

/** The selectors of a stylesheet that name no evcert class. */
function unscoped( css ) {
	const bad = [];
	const plain = css.replace( /\/\*[\s\S]*?\*\//g, '' ).replace( /@(?:-webkit-)?keyframes[^{]*\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, '' ).replace( /@font-face\s*\{[^{}]*\}/g, '' );
	plain.replace( /([^{}@;]+)\{[^{}]*\}/g, ( match, list ) => {
		for ( const one of selectors( list ) ) {
			if ( ! /evcert/.test( one ) ) {
				bad.push( one );
			}
		}
		return '';
	} );
	return bad;
}

test( 'the shipped stylesheets only select the plugin\'s own markup', ( t ) => {
	const files = [
		...( existsSync( join( root, 'build-signer' ) ) ? readdirSync( join( root, 'build-signer' ) ).filter( ( f ) => f.endsWith( '.css' ) ).map( ( f ) => join( 'build-signer', f ) ) : [] ),
		...( existsSync( join( root, 'assets/css' ) ) ? readdirSync( join( root, 'assets/css' ) ).filter( ( f ) => f.endsWith( '.min.css' ) && ! f.startsWith( 'verify.' ) ).map( ( f ) => join( 'assets/css', f ) ) : [] ),
	];
	if ( ! files.length ) {
		t.skip( 'Not built.' );
		return;
	}
	for ( const file of files ) {
		assert.deepEqual( unscoped( readFileSync( join( root, file ), 'utf8' ) ), [], file );
	}
} );

test( 'a selector without the prefix is found', () => {
	assert.deepEqual( unscoped( '.evcert-a .b{x:1}.typography-block-support-panel .c{y:2}@media(min-width:1px){.evcert-d{z:3}}' ), [ '.typography-block-support-panel .c' ] );
	assert.deepEqual( unscoped( ':where(.evcert-a,.alignfull){x:1}' ), [] );
} );
