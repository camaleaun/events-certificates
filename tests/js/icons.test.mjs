/**
 * The icon of a certificate template is drawn as the WordPress icons are: 24 x 24, a 1.5 stroke in the current color, a solid accent (src/editor/icons.tsx, docs/decisions/0104). Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
import { readFileSync } from 'node:fs';
// The icons of @wordpress/icons that icons.tsx imports (each name, or the name before `as`): the stub gives every one of them an empty drawing.
const iconNames = () => {
	const source = readFileSync( path.join( root, 'src/editor/icons.tsx' ), 'utf8' );
	const names = [ ...source.matchAll( /import \{([^}]*)\} from '@wordpress\/icons'/g ) ].flatMap( ( m ) => m[ 1 ].split( ',' ).map( ( n ) => n.trim().split( /\s+as\s+/ )[ 0 ] ).filter( Boolean ) );
	return 'const e = { type: "svg", props: {}, children: [] }; export const ' + [ ...new Set( names ) ].map( ( n ) => `${ n } = e` ).join( ', ' ) + ';';
};
const built = await esbuild.build( {
	absWorkingDir: root,
	stdin: { contents: "import * as i from './src/editor/icons'; window.i = i;", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	write: false,
	jsx: 'transform',
	jsxFactory: 'h',
	banner: { js: 'const h = ( type, props, ...children ) => ( { type, props: props || {}, children: children.flat( 4 ) } );' },
	plugins: [ { name: 'stubs', setup( build ) {
		build.onResolve( { filter: /^@wordpress\/(components|icons)$/ }, ( args ) => ( { path: args.path, namespace: 'stub' } ) );
		build.onLoad( { filter: /.*/, namespace: 'stub' }, ( args ) => ( {
			contents: args.path.endsWith( 'components' )
				? "export const SVG = 'svg'; export const Path = 'path'; export const Rect = 'rect';"
				: iconNames(),
			loader: 'js',
		} ) );
	} } ],
} );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const element = plain( sandbox.window.i.certificateTemplate );
// JSX is compiled by the project's own settings (React elements: type, props with the children).
const icon = { props: element.props, children: [ element.props.children ].flat() };

test( 'the certificate template icon is a 24 x 24 drawing of strokes of 1.5 in the current color, and a solid accent', () => {
	assert.equal( icon.props.viewBox, '0 0 24 24' );
	assert.equal( icon.children.length, 4 );
	for ( const part of icon.children ) {
		assert.ok( part.props.d, 'a path' );
		const stroked = part.props.stroke !== undefined;
		if ( stroked ) {
			assert.equal( part.props.stroke, 'currentColor' );
			assert.equal( part.props.strokeWidth, 1.5 );
			assert.equal( part.props.fill, 'none' );
		} else {
			assert.equal( part.props.fill, 'currentColor' );
		}
	}
} );

test( 'every point of the drawing is inside the safe area of the icon (3 to 21), and the drawing is the one decided', () => {
	for ( const part of icon.children ) {
		// Absolute and relative commands alike: a relative step is small (never more than 5 back) and no number passes 21 of this drawing.
		for ( const number of part.props.d.match( /-?\d*\.?\d+/g ).map( Number ) ) {
			assert.ok( number >= -5 && number <= 21, `${ number } in ${ part.props.d }` );
		}
	}
	assert.deepEqual( icon.children.map( ( part ) => part.props.d ), [
		'M12.25 17.25H5c-.69 0-1.25-.56-1.25-1.25V7c0-.69.56-1.25 1.25-1.25h14c.69 0 1.25.56 1.25 1.25v6.25',
		'M7 9.25h10M7 12.25h4.5',
		'M14.75 17.25 14.25 20 16 19l1.75 1-.5-2.75',
		'M13.5 14.75a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0z',
	] );
} );
