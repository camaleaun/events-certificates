/**
 * Opacity and Rotation go by steps (20% and 90°), and the open value is one click away (src/editor/steps.ts, docs/decisions/0072). Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as steps from './src/editor/steps'; window.steps = steps;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const s = sandbox.window.steps;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );

test( 'the steps are what the owner asked: six of 20% and four of 90 degrees', () => {
	assert.deepEqual( plain( s.OPACITY_STEPS ), [ 0, 0.2, 0.4, 0.6, 0.8, 1 ] );
	assert.deepEqual( plain( s.ROTATION_STEPS ), [ 0, 90, 180, 270 ] );
} );

test( 'a value is on a step, or it is not (and then the open value is shown)', () => {
	assert.equal( s.stepIndex( 0.2, s.OPACITY_STEPS ), 1 );
	assert.equal( s.stepIndex( 0.6000000000000001, s.OPACITY_STEPS ), 3, 'noise of a division is the same step' );
	assert.equal( s.stepIndex( 1, s.OPACITY_STEPS ), 5 );
	assert.equal( s.stepIndex( 0.35, s.OPACITY_STEPS ), -1 );
	assert.equal( s.isCustomStep( 0.35, s.OPACITY_STEPS ), true );
	assert.equal( s.isCustomStep( 0.4, s.OPACITY_STEPS ), false );
	assert.equal( s.stepIndex( 180, s.ROTATION_STEPS ), 2 );
	assert.equal( s.isCustomStep( 45, s.ROTATION_STEPS ), true );
} );

test( 'no value is the first step of a rotation and the last of an opacity: what a new block has', () => {
	assert.equal( s.stepIndex( s.withDefault( undefined, 1 ), s.OPACITY_STEPS ), 5 );
	assert.equal( s.stepIndex( s.withDefault( undefined, 0 ), s.ROTATION_STEPS ), 0 );
	assert.equal( s.withDefault( 0.4, 1 ), 0.4 );
} );

test( 'a turn is on a step when it is the same angle: 450 and -90 are 90 and 270, and the value kept is not changed', () => {
	assert.equal( s.stepIndex( 450, s.ROTATION_STEPS, 360 ), 1 );
	assert.equal( s.stepIndex( -90, s.ROTATION_STEPS, 360 ), 3 );
	assert.equal( s.stepIndex( 360, s.ROTATION_STEPS, 360 ), 0 );
	assert.equal( s.stepIndex( 450, s.ROTATION_STEPS ), -1, 'with no turn, 450 is not a step' );
} );

test( 'the slider position is the step, and moving it gives the value of the step', () => {
	assert.equal( s.stepValue( 2, s.OPACITY_STEPS ), 0.4 );
	assert.equal( s.stepValue( 3, s.ROTATION_STEPS ), 270 );
	assert.equal( s.stepValue( 99, s.ROTATION_STEPS ), 270, 'out of range is the last step' );
	assert.equal( s.stepValue( -1, s.ROTATION_STEPS ), 0, 'and the first' );
} );

test( 'a turn typed in the open field is a whole angle from 0 to 359', () => {
	assert.equal( s.turnFrom( '45' ), 45 );
	assert.equal( s.turnFrom( '450' ), 90 );
	assert.equal( s.turnFrom( '-90' ), 270 );
	assert.equal( s.turnFrom( '12.6' ), 13, 'the PDF takes whole degrees' );
	assert.equal( s.turnFrom( '' ), undefined );
	assert.equal( s.turnFrom( 'abc' ), undefined );
} );

test( 'an opacity typed in the open field is a percent from 0 to 100, kept as 0 to 1', () => {
	assert.equal( s.opacityFrom( '35' ), 0.35 );
	assert.equal( s.opacityFrom( '120' ), 1 );
	assert.equal( s.opacityFrom( '-5' ), 0 );
	assert.equal( s.opacityFrom( '' ), undefined );
} );

test( 'the nearest step of a value: a tie goes up, and a turn is measured around the circle', () => {
	assert.equal( s.nearestStep( 0.35, s.OPACITY_STEPS ), 2, '35% is nearer 40%' );
	assert.equal( s.nearestStep( 0.29, s.OPACITY_STEPS ), 1, '29% is nearer 20%' );
	assert.equal( s.nearestStep( 0.3, s.OPACITY_STEPS ), 2, 'a tie goes up (0.3 is as far from 0.2 as from 0.4)' );
	assert.equal( s.nearestStep( 0.99, s.OPACITY_STEPS ), 5 );
	assert.equal( s.nearestStep( 0.4, s.OPACITY_STEPS ), 2, 'a value on a step is that step' );
	assert.equal( s.nearestStep( 359, s.ROTATION_STEPS, 360 ), 0, '359 degrees is a degree from 0' );
	assert.equal( s.nearestStep( 44, s.ROTATION_STEPS, 360 ), 0 );
	assert.equal( s.nearestStep( 46, s.ROTATION_STEPS, 360 ), 1 );
	assert.equal( s.nearestStep( -100, s.ROTATION_STEPS, 360 ), 3, '-100 is 260, nearest 270' );
	assert.equal( s.nearestStep( 450, s.ROTATION_STEPS, 360 ), 1, '450 is 90' );
} );

test( 'the steps button is never disabled: off the steps, going back takes the nearest step; on a step it only switches', () => {
	assert.deepEqual( plain( s.stepToggle( true, -1, 2 ) ), { open: false, step: 2 } );
	assert.deepEqual( plain( s.stepToggle( true, 3, 3 ) ), { open: false } );
	assert.deepEqual( plain( s.stepToggle( false, 3, 3 ) ), { open: true } );
} );

test( 'a percent typed with decimals is kept to a whole percent', () => {
	assert.equal( s.opacityFrom( '35.5%' ), 0.36 );
	assert.equal( s.opacityFrom( '35%' ), 0.35 );
} );
