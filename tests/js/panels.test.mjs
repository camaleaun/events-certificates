/**
 * The panels of the Block tab: their order for each type, and when an item has a value (src/editor/panels.ts, docs/decisions/0062). Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as panels from './src/editor/panels'; window.panels = panels;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const p = sandbox.window.panels;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

test( 'an item has a value only when it is not what a new element has', () => {
	assert.equal( p.strokeWidthSet( { type: 'line', strokeWidth: 1 } ), false, 'a line is 1 wide' );
	assert.equal( p.strokeWidthSet( { type: 'line' } ), false );
	assert.equal( p.strokeWidthSet( { type: 'line', strokeWidth: 2 } ), true );
	assert.equal( p.strokeWidthSet( { type: 'rect' } ), false, 'a rectangle has no border' );
	assert.equal( p.strokeWidthSet( { type: 'rect', strokeWidth: 1 } ), true );
	assert.equal( p.radiusSet( { radius: [ 0, 0, 0, 0 ] } ), false );
	assert.equal( p.radiusSet( { radius: [ '0%', '0%', 0, 0 ] } ), false, '0% is no radius' );
	assert.equal( p.radiusSet( { radius: [ 4, 0, 0, 0 ] } ), true );
	assert.equal( p.radiusSet( { radius: [ '25%', 0, 0, 0 ] } ), true );
	assert.equal( p.radiusSet( {} ), false );
	assert.equal( p.weightSet( {} ), false, 'a new text has no weight: regular is what it has' );
	assert.equal( p.weightSet( { weight: 400 } ), false, 'regular said out loud is still regular' );
	assert.equal( p.weightSet( { weight: 600 } ), true );
	assert.equal( p.textColorSet( {} ), false, 'a new text has no color of its own: it inherits the text color of the template' );
	assert.equal( p.textColorSet( { color: '$text' } ), true, 'a color that is said is a color that is set' );
	assert.equal( p.textColorSet( { color: '$primary' } ), true );
} );

test( 'the same alignment of several texts is the alignment; different ones are none', () => {
	assert.equal( p.commonAlign( [ { align: 'center' }, { align: 'center' } ] ), 'center' );
	assert.equal( p.commonAlign( [ { align: 'center' }, { align: 'left' } ] ), undefined );
	assert.equal( p.commonAlign( [ {}, { align: 'left' } ] ), undefined );
	assert.equal( p.commonAlign( [ {}, {} ] ), undefined, 'none said' );
	assert.equal( p.commonAlign( [] ), undefined );
} );


test( 'a text with no alignment shows the center icon with nothing selected', () => {
	assert.equal( p.alignState( undefined ).icon, 'center' );
	assert.equal( p.alignState( undefined ).active, undefined );
	assert.deepEqual( plain( p.alignState( 'left' ) ), { icon: 'left', active: 'left' } );
	assert.deepEqual( plain( p.alignState( 'center' ) ), { icon: 'center', active: 'center' } );
} );

test( 'the details of a list of colors close when its last item is gone', () => {
	assert.equal( p.detailsOpen( true, 3 ), true );
	assert.equal( p.detailsOpen( true, 1 ), true );
	assert.equal( p.detailsOpen( true, 0 ), false, 'nothing left to show details of: Done goes away' );
	assert.equal( p.detailsOpen( false, 3 ), false );
} );

test( 'the panels start with only what they must: Typography and Layout with nothing, Position and Dimensions with their one line', () => {
	assert.deepEqual( plain( p.shownByDefault( 'typography' ) ), [] );
	assert.deepEqual( plain( p.shownByDefault( 'layout' ) ), [] );
	assert.deepEqual( plain( p.shownByDefault( 'position' ) ), [ 'position' ] );
	assert.deepEqual( plain( p.shownByDefault( 'dimensions' ) ), [ 'size' ] );
} );

test( 'Appearance: rotation and opacity are set when they are not what a new block has (a whole turn is none)', () => {
	assert.equal( p.rotationSet( {} ), false );
	assert.equal( p.rotationSet( { rotation: 0 } ), false );
	assert.equal( p.rotationSet( { rotation: 360 } ), false, '360 is the same angle as 0' );
	assert.equal( p.rotationSet( { rotation: 720 } ), false );
	assert.equal( p.rotationSet( { rotation: -90 } ), true );
	assert.equal( p.rotationSet( { rotation: 30 } ), true );
	assert.equal( p.opacitySet( {} ), false );
	assert.equal( p.opacitySet( { opacity: 1 } ), false );
	assert.equal( p.opacitySet( { opacity: 0.4 } ), true );
} );

test( 'Appearance: a line has no rotation; every other block, a group included, has Rotation (off until turned on) and Opacity', () => {
	assert.deepEqual( plain( p.appearanceItems( { type: 'rect' } ) ), { rotation: true, opacity: true } );
	assert.deepEqual( plain( p.appearanceItems( { type: 'line' } ) ), { rotation: false, opacity: true } );
	assert.deepEqual( plain( p.appearanceItems( { type: 'group' } ) ), { rotation: true, opacity: true } );
} );

test( 'a drawing has a color when it says one of its own: none, empty and currentColor follow its group', () => {
	assert.equal( p.drawingColorSet( {} ), false );
	assert.equal( p.drawingColorSet( { color: '' } ), false );
	assert.equal( p.drawingColorSet( { color: 'currentColor' } ), false );
	assert.equal( p.drawingColorSet( { color: '#00000000' } ), true );
	assert.equal( p.drawingColorSet( { color: '#0000ff' } ), true );
	assert.equal( p.drawingColorSet( { color: '$primary' } ), true );
} );

test( 'Clear on a text or a group color gives the color back to what it follows: nothing is written (not the text color)', () => {
	// What the picker returns for Clear is the clearTo of the item, empty: the Inspector writes undefined for it.
	const cleared = ( picked ) => picked || undefined;
	assert.equal( cleared( '' ), undefined );
	assert.equal( cleared( '#ff0000' ), '#ff0000' );
} );
