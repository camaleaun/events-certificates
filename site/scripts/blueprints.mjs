// Writes the Playground blueprints (.wordpress-org/blueprints/) from src/data/blueprints.ts and bin/demo/seed.php: the same seed that makes the demo sites
// of the screenshots, run inside Playground.
//
//   npm run blueprints            write them
//   npm run blueprints -- --check fail when a committed blueprint is not what the data and the seed say (npm run check)
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blueprints } from '../src/data/blueprints.ts';
import { product } from '../src/product.ts';

const here = dirname( fileURLToPath( import.meta.url ) );
const out = resolve( here, '../../.wordpress-org/blueprints' );
const seed = readFileSync( resolve( here, '../../bin/demo/seed.php' ), 'utf8' ).replace( /^<\?php\s*/, '' );
const zip = `https://raw.githubusercontent.com/${ product.repo }/playground/events-certificates.zip`;

const build = ( scenario, spec ) => ( {
	$schema: 'https://playground.wordpress.net/blueprint-schema.json',
	meta: { title: spec.title, description: spec.description, author: 'camaleaun', categories: [ 'Plugin' ] },
	landingPage: spec.landing,
	preferredVersions: { php: '8.3', wp: 'latest' },
	features: { networking: true },
	login: true,
	steps: [
		...spec.plugins.map( ( slug ) => ( { step: 'installPlugin', pluginData: { resource: 'wordpress.org/plugins', slug }, options: { activate: true } } ) ),
		{ step: 'installPlugin', pluginData: { resource: 'url', url: zip }, options: { activate: true } },
		{
			step: 'runPHP',
			// The seed, as it is, with the case and the language set before it and the light data (one class) for the browser.
			code: `<?php\nrequire_once '/wordpress/wp-load.php';\n$evcert_demo_scenario = '${ scenario }';\n$evcert_demo_locale = 'en';\n$evcert_demo_light = true;\n${ seed }`,
		},
	],
} );

let stale = false;
for ( const [ scenario, spec ] of Object.entries( blueprints ) ) {
	const text = JSON.stringify( build( scenario, spec ), null, '\t' ) + '\n';
	const file = resolve( out, spec.file );
	if ( process.argv.includes( '--check' ) ) {
		if ( ! existsSync( file ) || readFileSync( file, 'utf8' ) !== text ) {
			console.error( `${ spec.file }: out of date. Write it again: npm run blueprints` );
			stale = true;
		}
	} else {
		mkdirSync( out, { recursive: true } );
		writeFileSync( file, text );
		console.log( `${ spec.file }: ${ scenario }` );
	}
}
if ( stale ) {
	process.exit( 1 );
}
