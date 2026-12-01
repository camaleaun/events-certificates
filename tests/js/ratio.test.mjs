/**
 * The link between Width and Height (src/editor/ratio.ts): with the ratio locked, changing one side changes the other. Run: npm run test:js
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
	entryPoints: [ 'src/editor/ratio.ts' ],
	bundle: true,
	write: false,
	format: 'iife',
	globalName: 'ratio',
	alias: { '@camaleaun/draw': 'vendor/camaleaun/draw/packages/js/src/index.ts' },
} );
const sandbox = {};
vm.runInNewContext( built.outputFiles[ 0 ].text + ';this.ratio = ratio;', sandbox );
const r = sandbox.ratio;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const box = { x: 10, y: 20, w: 200, h: 100 };

test( 'locked, a width changes the height and a height changes the width', () => {
	assert.deepEqual( plain( r.ratioPatch( box, { w: 100 }, 2 ) ), { x: 10, y: 20, w: 100, h: 50 } );
	assert.deepEqual( plain( r.ratioPatch( box, { h: 25 }, 2 ) ), { x: 10, y: 20, w: 50, h: 25 } );
	assert.deepEqual( plain( r.ratioPatch( box, { x: 30 }, 2 ) ), { x: 30, y: 20, w: 200, h: 100 }, 'a position is not a size' );
} );

test( 'unlocked, or with a ratio that is none, both sides stay as typed', () => {
	assert.deepEqual( plain( r.ratioPatch( box, { w: 100 }, undefined ) ), { x: 10, y: 20, w: 100, h: 100 } );
	for ( const bad of [ 0, -2, NaN, Infinity ] ) {
		assert.deepEqual( plain( r.ratioPatch( box, { h: 40 }, bad ) ), { x: 10, y: 20, w: 200, h: 40 }, String( bad ) );
	}
} );

test( 'the side that follows is rounded to two decimals', () => {
	assert.equal( r.ratioPatch( { x: 0, y: 0, w: 30, h: 10 }, { w: 10 }, 3 ).h, 3.33 );
	assert.equal( r.ratioPatch( { x: 0, y: 0, w: 30, h: 10 }, { h: 3.333 }, 3 ).w, 10 );
} );

test( 'which sides cannot be typed: the one an axis that fills decides, and the one the lock derives from a filled axis', () => {
	const none = { w: false, h: false };
	assert.deepEqual( plain( r.sizeDisabled( { fills: none, locked: false, textAuto: false } ) ), none );
	assert.deepEqual( plain( r.sizeDisabled( { fills: { w: true, h: false }, locked: false, textAuto: false } ) ), { w: true, h: false } );
	assert.deepEqual( plain( r.sizeDisabled( { fills: { w: false, h: true }, locked: true, textAuto: false } ) ), { w: true, h: true }, 'locked, a height that fills decides the width too' );
	assert.deepEqual( plain( r.sizeDisabled( { fills: { w: true, h: false }, locked: true, textAuto: false } ) ), { w: true, h: true }, 'and a width that fills decides the height' );
	assert.deepEqual( plain( r.sizeDisabled( { fills: none, locked: true, textAuto: false } ) ), none, 'locked with nothing filled: both can be typed' );
	assert.deepEqual( plain( r.sizeDisabled( { fills: none, locked: false, textAuto: true } ) ), { w: false, h: true }, 'a text in Auto height has no height to type' );
} );

test( 'the link is for the shapes, the QR code, the drawings and the signature', () => {
	for ( const type of [ 'rect', 'ellipse', 'qr', 'svg', 'signature' ] ) {
		assert.equal( r.canLockRatio( type ), true, type );
	}
	for ( const type of [ 'text', 'group', 'verification', 'line', 'image', 'path' ] ) {
		assert.equal( r.canLockRatio( type ), false, type );
	}
} );

test( 'locking keeps the ratio the block has (a drawing, its viewBox\'s); unlocking takes it away', () => {
	assert.deepEqual( plain( r.lockPatch( { type: 'rect', w: 200, h: 100 }, { w: 200, h: 100 } ) ), { lock: 2, h: 100 } );
	assert.deepEqual( plain( r.lockPatch( { type: 'svg', vw: 24, vh: 12, w: 120, h: 90 }, { w: 120, h: 90 } ) ), { lock: 2, h: 60 }, 'a drawing snaps to its viewBox' );
	const layout = { h: { mode: 'start', start: '0px', size: '96px' }, v: { mode: 'start', start: '0px', size: '48px' }, ref: 'page' };
	assert.deepEqual( plain( r.lockPatch( { type: 'rect', w: 96, h: 48, layout }, { w: 96, h: 48 } ) ), { lock: 2 }, 'with a layout the sizes are its own' );
	const off = r.lockPatch( { type: 'rect', lock: 2, w: 96, h: 48 }, { w: 96, h: 48 } );
	assert.ok( 'lock' in off && off.lock === undefined, 'the lock is taken away' );
} );
