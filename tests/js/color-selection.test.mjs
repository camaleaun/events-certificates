/**
 * Which swatch of the color popover is marked for a value, what picking does, and when Clear is offered (src/editor/color-selection.ts, docs/decisions/0097).
 * Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( {
	absWorkingDir: root,
	stdin: { contents: "import * as c from './src/editor/color-selection'; window.sel = c;", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	write: false,
	plugins: [
		{
			name: 'stub-i18n',
			setup( build ) {
				build.onResolve( { filter: /^@wordpress\/i18n$/ }, () => ( { path: 'i18n', namespace: 'stub' } ) );
				build.onLoad( { filter: /.*/, namespace: 'stub' }, () => ( { contents: 'export const __ = ( s ) => s; export const sprintf = ( s, ...a ) => a.reduce( ( t, v ) => t.replace( "%s", v ), s );', loader: 'js' } ) );
			},
		},
	],
} );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const c = sandbox.window.sel;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

const design = {
	page: { w: 100, h: 100, safe: 0, bg: '$background' },
	palette: [ { slug: 'base', name: 'White', color: '#ffffff' }, { slug: 'ink', name: 'Ink', color: '#000000' }, { slug: 'blueberry', name: 'Blueberry', color: '#3858e9' } ],
	colors: {
		primary: { name: 'Primary', light: '$blueberry' },
		text: { name: 'Text', light: '#000000' },
		background: { name: 'Background', light: '#ffffff' },
		clear: { name: 'Clear', light: '#00000000' },
		empty: { name: 'Empty', light: '' },
	},
	elements: [],
};

test( 'a swatch is marked for a reference to it: an Element first, then the Theme', () => {
	assert.deepEqual( plain( c.selectedSwatch( design, '$primary' ) ), { group: 'elements', slug: 'primary' } );
	assert.deepEqual( plain( c.selectedSwatch( design, '$blueberry' ) ), { group: 'theme', slug: 'blueberry' } );
	assert.deepEqual( plain( c.selectedSwatch( design, '$clear' ) ), { group: 'elements', slug: 'clear' } );
	// A Theme swatch and an Element that share the slug and the color: the reference is the Element.
	const both = { ...design, palette: [ ...design.palette, { slug: 'text', name: 'Ink 2', color: '#000000' } ] };
	assert.deepEqual( plain( c.selectedSwatch( both, '$text' ) ), { group: 'elements', slug: 'text' } );
	// An Element that is empty is not offered: the reference falls to the Theme, if it has the slug.
	const empty = { ...design, palette: [ ...design.palette, { slug: 'empty', name: 'Empty swatch', color: '#123456' } ] };
	assert.deepEqual( plain( c.selectedSwatch( empty, '$empty' ) ), { group: 'theme', slug: 'empty' } );
	assert.equal( c.selectedSwatch( design, '$empty' ), null );
} );

test( 'a literal color, currentColor, a transparent color, a built-in color the design does not have and no color mark no swatch', () => {
	for ( const value of [ '#ffffff', '#FFFFFF', '#3858E9', 'currentColor', '#00000000', 'transparent', '$text-not-here', '', undefined, { light: '#fff' } ] ) {
		assert.equal( c.selectedSwatch( design, value ), null, String( JSON.stringify( value ) ) );
	}
} );

test( 'the key the palette is given: the group and the slug, or one no swatch has', () => {
	assert.equal( c.swatchKey( { group: 'elements', slug: 'primary' } ), 'e:primary' );
	assert.equal( c.swatchKey( { group: 'theme', slug: 'blueberry' } ), 't:blueberry' );
	assert.equal( c.swatchKey( null ), c.NO_SWATCH );
	assert.notEqual( c.NO_SWATCH, '' );
	assert.equal( c.paletteSwatch( design.palette, '$ink' ), 'ink' );
	assert.equal( c.paletteSwatch( design.palette, '#000000' ), c.NO_SWATCH );
	assert.equal( c.paletteSwatch( design.palette, undefined ), c.NO_SWATCH );
} );

test( 'picking a swatch is a reference to it; the marked one picked again keeps the color; a custom color is the color', () => {
	assert.equal( c.swatchPicked( '#3858e9', 'e:primary', '$primary' ), '$primary' );
	assert.equal( c.swatchPicked( '#000000', 't:ink', '#000000' ), '$ink' );
	assert.equal( c.swatchPicked( '#abcdef', undefined, '$primary' ), '#abcdef' );
	assert.equal( c.swatchPicked( undefined, undefined, '$primary' ), null, 'the marked swatch picked again is "keep"' );
	assert.equal( c.swatchPicked( undefined, undefined, '' ), null );
} );

test( 'Clear is offered whenever the value is not what Clear gives, a transparent one included', () => {
	assert.equal( c.canClear( '$primary', '' ), true );
	assert.equal( c.canClear( '#00000000', '' ), true );
	assert.equal( c.canClear( '$clear', '' ), true );
	assert.equal( c.canClear( '', '' ), false );
	assert.equal( c.canClear( undefined, '' ), false );
	assert.equal( c.canClear( '$background', '$background' ), false );
	assert.equal( c.canClear( '#ffffff', '$background' ), true );
} );

test( 'what the custom color button shows: nothing for no color, the color, and a transparent one as transparent', () => {
	assert.equal( c.pickerValue( design, '', 'light' ), undefined );
	assert.equal( c.pickerValue( design, undefined, 'light' ), undefined );
	assert.equal( c.pickerValue( design, '$primary', 'light' ), '#3858e9' );
	assert.equal( c.pickerValue( design, '$clear', 'light' ), '#00000000' );
	assert.equal( c.pickerValue( design, '#00000000', 'light' ), '#00000000' );
	assert.equal( c.pickerValue( design, 'transparent', 'light' ), '#00000000' );
	assert.equal( c.pickerValue( design, '#FFFFFF', 'light' ), '#FFFFFF' );
} );

test( 'the label of a color: its name for a reference, "Transparent" for a clear one, the value for a literal, never a throw', () => {
	assert.equal( c.colorLabel( design, '$primary' ), 'Primary' );
	assert.equal( c.colorLabel( design, '$blueberry' ), 'Blueberry' );
	assert.equal( c.colorLabel( design, '#00000000' ), 'Transparent' );
	assert.equal( c.colorLabel( design, 'transparent' ), 'Transparent' );
	assert.equal( c.colorLabel( design, 'currentColor' ), 'Current color' );
	assert.equal( c.colorLabel( design, '#ffffff' ), '#ffffff' );
	assert.equal( c.colorLabel( design, '' ), 'None' );
	assert.equal( c.colorLabel( design, { light: '#fff' } ), 'None', 'a value that is not text does not throw' );
} );

test( 'no color: unset, empty, none, transparent, a clear hex, currentColor and a reference that resolves to nothing are the empty circle; a color is not', () => {
	for ( const value of [ undefined, '', 'none', 'transparent', '#00000000', '#0000', 'currentColor', 'CURRENTCOLOR', '$clear' ] ) {
		assert.equal( c.isEmptyColor( design, value, 'light' ), true, String( value ) );
	}
	for ( const value of [ '#ff0000', '#FFFFFF', '$primary', '$text' ] ) {
		assert.equal( c.isEmptyColor( design, value, 'light' ), false, String( value ) );
	}
} );

test( 'a drawing has a color of its own unless it says none, empty or currentColor: then it follows its group, and Clear has nothing to clear', () => {
	assert.equal( c.ownColor( undefined ), undefined );
	assert.equal( c.ownColor( '' ), undefined );
	assert.equal( c.ownColor( 'currentColor' ), undefined );
	assert.equal( c.ownColor( 'CurrentColor' ), undefined );
	assert.equal( c.ownColor( '#00000000' ), '#00000000', 'an explicit none is its own' );
	assert.equal( c.ownColor( '#0000ff' ), '#0000ff' );
	assert.equal( c.canClear( c.ownColor( 'currentColor' ), '' ), false );
	assert.equal( c.canClear( c.ownColor( '#00000000' ), '' ), true, 'a clear color can be cleared to follow the group' );
} );

test( 'the label of no color is the one the caller gives (Inherited), a transparent color stays Transparent', () => {
	assert.equal( c.colorLabel( design, undefined, 'Inherited' ), 'Inherited' );
	assert.equal( c.colorLabel( design, '', 'Inherited' ), 'Inherited' );
	assert.equal( c.colorLabel( design, 'currentColor', 'Inherited' ), 'Inherited' );
	assert.equal( c.colorLabel( design, '#00000000', 'Inherited' ), 'Transparent' );
	assert.equal( c.colorLabel( design, '#ff0000', 'Inherited' ), '#ff0000' );
} );
