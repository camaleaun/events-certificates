#!/usr/bin/env node
/**
 * Writes the docs page of what a person can do and which ability and palette command does it, from docs/parity.json (docs/decisions/0064).
 * tests/js/parity.test.mjs fails when the page is not what this writes.
 *
 * Usage: node bin/parity.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname( path.dirname( fileURLToPath( import.meta.url ) ) );
export const MANIFEST = path.join( root, 'docs/parity.json' );
export const PAGE = path.join( root, 'site/src/content/docs/reference/parity.md' );

const cell = ( text ) => ( text ? String( text ).replace( /\|/g, '\\|' ) : '' );
const code = ( text ) => ( text ? `\`${ text }\`` : '' );

/** The page: one table for each screen. */
export function render( manifest ) {
	const screens = [ ...new Set( manifest.actions.map( ( a ) => a.screen ) ) ];
	const out = [
		'---',
		'title: "What an agent and the palette can do"',
		'description: "Every action of the interface, with the ability and the command palette entry that do it."',
		'---',
		'',
		'This table is made from `docs/parity.json` in the plugin: each thing a person does on a screen, the **ability** an AI agent uses for it (see [Abilities](../abilities/)) and the **command** of the palette (Cmd/Ctrl + K) that goes to it. An action with no ability says why.',
		'',
	];
	for ( const screen of screens ) {
		out.push( `## ${ screen }`, '', '| Action | Ability | Palette | Note |', '|---|---|---|---|' );
		for ( const a of manifest.actions.filter( ( x ) => x.screen === screen ) ) {
			const commands = [ a.command, ...( a.alsoCommands || [] ) ].filter( Boolean ).map( code ).join( ', ' );
			out.push( `| ${ cell( a.action ) } | ${ code( a.ability ) } | ${ commands } | ${ cell( a.note ) } |` );
		}
		out.push( '' );
	}
	return out.join( '\n' );
}

if ( process.argv[ 1 ] === fileURLToPath( import.meta.url ) ) {
	writeFileSync( PAGE, render( JSON.parse( readFileSync( MANIFEST, 'utf8' ) ) ) );
	console.log( 'parity: wrote ' + path.relative( root, PAGE ) );
}
