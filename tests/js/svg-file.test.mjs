/**
 * The viewBox of an svg element (src/editor/svg-file.ts): its origin, and its size that is the element's own when it says none. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as f from './src/editor/svg-file'; window.f = f;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const f = sandbox.window.f;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

test( 'the viewBox of an svg is its origin and its size; with no viewBox size it is the element\'s size, and with neither 100 by 100', () => {
	assert.deepEqual( plain( f.viewBoxOf( { vw: 24, vh: 24, w: 96, h: 96 } ) ), { vx: 0, vy: 0, vw: 24, vh: 24 } );
	assert.deepEqual( plain( f.viewBoxOf( { vx: -2, vy: 3, vw: 24, vh: 28 } ) ), { vx: -2, vy: 3, vw: 24, vh: 28 } );
	assert.deepEqual( plain( f.viewBoxOf( { w: 48, h: 30 } ) ), { vx: 0, vy: 0, vw: 48, vh: 30 } );
	assert.deepEqual( plain( f.viewBoxOf( {} ) ), { vx: 0, vy: 0, vw: 100, vh: 100 } );
} );

test( 'the viewBox as text, as the attribute says it', () => {
	assert.equal( f.viewBoxText( { vw: 24, vh: 24 } ), '0 0 24 24' );
	assert.equal( f.viewBoxText( { vx: -2, vy: 3.5, vw: 24, vh: 28 } ), '-2 3.5 24 28' );
} );

test( 'a number typed in a field of the view box is the patch: a 0 origin is none, the size stays within the limit', () => {
	const none = f.viewBoxPatch( 'vx', 0 );
	assert.ok( 'vx' in none && none.vx === undefined, 'a 0 origin is written as none' );
	assert.deepEqual( plain( f.viewBoxPatch( 'vx', -2 ) ), { vx: -2 } );
	assert.deepEqual( plain( f.viewBoxPatch( 'vw', 24 ) ), { vw: 24 } );
	assert.deepEqual( plain( f.viewBoxPatch( 'vw', 0 ) ), {}, 'a size is at least 1' );
	assert.deepEqual( plain( f.viewBoxPatch( 'vw', 99999 ) ), { vw: 5000 }, 'and at most the limit' );
	assert.deepEqual( plain( f.viewBoxPatch( 'vx', 99999 ) ), { vx: 5000 } );
} );

test( 'the svg code of an element: its viewBox and one path each, fills of the theme as they are, or the color they have when it is resolved (the download)', () => {
	const el = { vx: -2, vy: 0, vw: 24, vh: 24, paths: [ { d: 'M0 0L10 10Z' }, { d: 'M1 1L5 5Z', fill: '$accent', rule: 'evenodd' }, { d: '' } ] };
	const code = f.svgCode( el );
	assert.ok( code.startsWith( '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2 0 24 24">' ) );
	assert.ok( ! /[\n\t]/.test( code ), 'no indentation and no line break' );
	assert.ok( code.includes( '<path d="M0 0L10 10Z"/>' ), 'no fill: the current color' );
	assert.ok( code.includes( '<path d="M1 1L5 5Z" fill="$accent" fill-rule="evenodd"/>' ) );
	assert.equal( ( code.match( /<path/g ) || [] ).length, 2, 'a path with no data is not written' );
	const file = f.svgCode( el, ( fill ) => ( fill === '$accent' ? '#3858e9' : '#000000' ) );
	assert.ok( file.includes( 'fill="#000000"' ) && file.includes( 'fill="#3858e9" fill-rule="evenodd"' ), 'the download has real colors' );
	assert.ok( ! f.svgCode( { paths: [ { d: 'M0 0"><script>' } ] } ).includes( '<script>' ), 'the data is escaped' );
} );

test( 'the name of the downloaded file comes from the title', () => {
	assert.equal( f.svgFileName( 'Meu Logo da Comunidade!' ), 'meu-logo-da-comunidade.svg' );
	assert.equal( f.svgFileName( '' ), 'drawing.svg' );
} );

test( 'the side of a drawing that says none is as big as its viewBox keeps its proportion (preserveAspectRatio): the placeholder follows the other side', () => {
	const at = ( width, height ) => plain( f.autoSizes( { vw: 842, vh: 595 }, width, height, 841.89 ) );
	assert.deepEqual( at( undefined, undefined ), [ 842, 595 ], 'neither: the viewBox' );
	// The width said as a share of the page (100% of 841.89): the height follows with the viewBox's proportion.
	assert.deepEqual( at( '100%', undefined ), [ null, 594.92 ] );
	assert.deepEqual( at( '30mm', undefined ), [ null, 60.09 ] );
	assert.deepEqual( at( undefined, '297.5px' ), [ 421, null ] );
	assert.deepEqual( at( '50px', '20px' ), [ null, null ], 'both said: nothing is auto' );
} );
