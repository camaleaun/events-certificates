// What the capture scripts share: the demo sites (scripts/demo-sites.sh), a logged-in Chrome on one and the ids its seed made.
// Uses the system Chrome, so no browser is downloaded.
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, readdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const here = dirname( fileURLToPath( import.meta.url ) );
export const siteRoot = resolve( here, '../..' );

/** The demo site of a case: its path, address and the seed's ids; null when it was not made (npm run demo-sites). */
export function demoSite( scenario, language = 'en' ) {
	// The pictures of a language other than English are taken on the site made for it (npm run demo-sites -- <case> br): its name is the community's.
	const suffix = language === 'en' ? '' : `-${ language }`;
	const path = join( process.env.EVCERT_DEMO_ROOT ?? join( homedir(), 'Studio' ), `evcert-demo-${ scenario }${ suffix }` );
	const ids = join( siteRoot, '.demo', `${ scenario }${ suffix }.json` );
	if ( ! existsSync( join( path, 'wp-config.php' ) ) || ! existsSync( ids ) ) {
		return null;
	}
	const wp = ( ...args ) => execFileSync( 'studio', [ 'wp', `--path=${ path }`, ...args ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ).trim();
	// A site that is stopped is started, and stopped again when the script ends.
	const status = JSON.parse( execFileSync( 'studio', [ 'site', 'status', '--path', path, '--format', 'json' ], { encoding: 'utf8', stdio: [ 'ignore', 'pipe', 'ignore' ] } ) );
	if ( ! status.isOnline ) {
		execFileSync( 'studio', [ 'site', 'start', '--path', path, '--skip-browser' ], { stdio: 'ignore' } );
		process.on( 'exit', () => execFileSync( 'studio', [ 'site', 'stop', '--path', path ], { stdio: 'ignore' } ) );
	}
	return { path, wp, url: wp( 'option', 'get', 'siteurl' ).replace( /\/$/, '' ), ids: JSON.parse( readFileSync( ids, 'utf8' ) ) };
}

/** A logged-in browser context: the admin bar's user is hidden, a screenshot shows the product and not who took it. */
export async function openBrowser( site, viewport, locale = 'en-US' ) {
	const browser = await chromium.launch( { channel: 'chrome' } );
	const context = await browser.newContext( { viewport: { width: viewport.width, height: viewport.height }, deviceScaleFactor: viewport.scale, locale } );
	await context.addInitScript( () => {
		addEventListener( 'DOMContentLoaded', () => {
			const style = document.createElement( 'style' );
			// The updates counter (a language pack to update, on a site in another language) is not what a picture is about either.
			style.textContent = '#wp-admin-bar-my-account,#wp-admin-bar-updates{display:none!important}';
			document.head.append( style );
		} );
	} );
	const page = await context.newPage();
	await page.goto( `${ site.url }/studio-auto-login?redirect_to=${ encodeURIComponent( `${ site.url }/wp-admin/` ) }` );
	return { browser, page };
}

/** The address of a manifest path, with the seed's ids. */
export const addressOf = ( site, path ) => site.url + path.replace( /\{(\w+)\}/g, ( match, key ) => String( site.ids[ key ] ?? match ) );

/** The plugin's translation for a language, read from the .po the development site has (msgid -> msgstr), so a scene can find a button by the name it has in that language. */
export function translator( wpLocale ) {
	if ( ! wpLocale ) {
		return ( text ) => text;
	}
	const file = join( process.env.EVCERT_PLUGIN_LANGUAGES ?? resolve( siteRoot, '../../../languages/plugins' ), `events-certificates-${ wpLocale }.po` );
	const map = new Map();
	if ( existsSync( file ) ) {
		const unquote = ( text ) => [ ...text.matchAll( /"((?:[^"\\]|\\.)*)"/g ) ].map( ( m ) => m[ 1 ] ).join( '' ).replace( /\\n/g, '\n' ).replace( /\\"/g, '"' );
		for ( const block of readFileSync( file, 'utf8' ).split( /\n\n+/ ) ) {
			const id = block.match( /^msgid ((?:"[^\n]*"\n?)+)/m );
			const str = block.match( /^msgstr ((?:"[^\n]*"\n?)+)/m );
			if ( id && str && unquote( str[ 1 ] ) ) {
				map.set( unquote( id[ 1 ] ), unquote( str[ 1 ] ) );
			}
		}
	}
	return ( text ) => map.get( text ) ?? text;
}

/**
 * Puts a demo site in a language for the pictures: WordPress's own language pack, and the plugin's translation copied from the development site
 * (.mo, .php and the editor's .json). It goes back to English when the script ends.
 */
export function useLocale( site, wpLocale ) {
	const from = process.env.EVCERT_PLUGIN_LANGUAGES ?? resolve( siteRoot, '../../../languages/plugins' );
	const to = join( site.path, 'wp-content/languages/plugins' );
	execFileSync( 'mkdir', [ '-p', to ] );
	for ( const file of readdirSync( from ).filter( ( name ) => name.startsWith( `events-certificates-${ wpLocale }` ) ) ) {
		copyFileSync( join( from, file ), join( to, file ) );
	}
	site.wp( 'language', 'core', 'install', wpLocale );
	site.wp( 'site', 'switch-language', wpLocale );
	process.on( 'exit', () => {
		try {
			execFileSync( 'studio', [ 'wp', `--path=${ site.path }`, 'site', 'switch-language', 'en_US' ], { stdio: 'ignore' } );
		} catch {}
	} );
}
