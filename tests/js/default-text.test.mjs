/**
 * The empty Text a blank template opens with and does not keep (src/editor/default-text.ts, docs/decisions/0080): as the post editor starts a new post with an empty paragraph that is not
 * saved when it stays empty. Run: npm run test:js
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( { absWorkingDir: root, stdin: { contents: "import * as d from './src/editor/default-text'; window.d = d;", resolveDir: root, loader: 'ts' }, bundle: true, format: 'iife', write: false } );
const sandbox = { window: {} };
vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
const d = sandbox.window.d;
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const fresh = () => ( { id: 'text-1', type: 'text', name: 'Text', x: 100, y: 200, w: 240 } );
const design = ( elements ) => ( { page: { w: 800, h: 600, safe: 0 }, colors: {}, palette: [], elements } );

test( 'a text that is as it was made is the default; any change makes it a text of the template', () => {
	assert.equal( d.isUnmodifiedDefault( fresh() ), true );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), runs: [] } ), true );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), runs: [ { text: '' } ] } ), true, 'no words' );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), x: 5, y: 6, w: 50, h: 10 } ), true, 'its box is no change: it prints nothing' );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), runs: [ { text: 'Hello' } ] } ), false );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), color: '$text' } ), false, 'a color is a change' );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), size: 20 } ), false );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), align: 'left' } ), false );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), name: 'Title' } ), false, 'a name of its own is a change' );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), slot: 'title' } ), false );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), locked: { move: true } } ), false );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), hidden: true } ), false );
	assert.equal( d.isUnmodifiedDefault( { ...fresh(), variants: [ { pt_BR: 'Olá' } ] } ), false );
	assert.equal( d.isUnmodifiedDefault( { id: 'r', type: 'rect', x: 0, y: 0, w: 10, h: 10 } ), false );
} );

test( 'an empty template starts with one empty Text; one that has something does not', () => {
	const made = d.seedBlank( design( [] ), () => fresh() );
	assert.deepEqual( plain( made.elements ), [ fresh() ] );
	const kept = design( [ { id: 'r', type: 'rect', x: 0, y: 0, w: 10, h: 10 } ] );
	assert.equal( d.seedBlank( kept, () => fresh() ), kept, 'the same design' );
} );

test( 'the lone empty Text is not kept: not saved, not exported', () => {
	const lone = design( [ fresh() ] );
	assert.deepEqual( plain( d.withoutLoneDefault( lone ).elements ), [] );
	const edited = design( [ { ...fresh(), runs: [ { text: 'Hi' } ] } ] );
	assert.equal( d.withoutLoneDefault( edited ), edited, 'typed words: kept' );
	const two = design( [ fresh(), { id: 'r', type: 'rect', x: 0, y: 0, w: 10, h: 10 } ] );
	assert.equal( d.withoutLoneDefault( two ), two, 'it is the only one that is dropped, not one among others' );
	const empty = design( [] );
	assert.equal( d.withoutLoneDefault( empty ), empty );
} );

const rectEl = ( id ) => ( { id, type: 'rect', x: 0, y: 0, w: 10, h: 10 } );

test( 'a delete that leaves nothing leaves one empty Text, as the post editor leaves an empty paragraph', () => {
	const make = () => fresh();
	const only = design( [ fresh() ] );
	const emptied = d.afterRemove( only, design( [] ), make );
	assert.deepEqual( plain( emptied.design.elements ), [ fresh() ] );
	assert.equal( emptied.seeded, 'text-1' );
	const withRect = design( [ fresh(), rectEl( 'r' ) ] );
	const rectGone = design( [ fresh() ] );
	assert.equal( d.afterRemove( withRect, rectGone, make ).design, rectGone, 'something is left: nothing is added' );
	assert.equal( d.afterRemove( withRect, rectGone, make ).seeded, null );
	const textGone = design( [ rectEl( 'r' ) ] );
	assert.equal( d.afterRemove( withRect, textGone, make ).seeded, null, 'the last Text, with other blocks left: nothing, as in the post' );
	const group = design( [ { id: 'g', type: 'group', x: 0, y: 0, w: 50, h: 50, children: [ fresh() ] } ] );
	assert.equal( d.afterRemove( group, design( [] ), make ).seeded, 'text-1', 'the group that held the only text' );
	const same = design( [ fresh() ] );
	assert.equal( d.afterRemove( same, same, make ).design, same, 'nothing changed: the same design' );
	assert.equal( d.afterRemove( design( [] ), design( [] ), make ).seeded, null, 'it was empty already: nothing is added again' );
} );

test( 'a sheet left with only the empty Text is not kept, on the front or on the back', () => {
	const back = { ...design( [ rectEl( 'r' ) ] ), back: { elements: [ fresh() ] } };
	assert.deepEqual( plain( d.withoutLoneDefault( back ).back.elements ), [], 'the declaration page too' );
	const kept = { ...design( [ rectEl( 'r' ) ] ), back: { elements: [ { ...fresh(), runs: [ { text: 'Hi' } ] } ] } };
	assert.equal( d.withoutLoneDefault( kept ), kept );
	const noBack = design( [ rectEl( 'r' ) ] );
	assert.equal( d.withoutLoneDefault( noBack ), noBack );
} );
