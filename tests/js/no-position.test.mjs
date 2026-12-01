/**
 * A block with no position (a file that writes x and y, which a block no longer reads) is drawn at the corner: the editor never does arithmetic on
 * undefined (no NaN in the page's svg). Run: npm run test:js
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
	stdin: { contents: "import { resolve, rectPath } from './src/editor/model'; window.m = { resolve, rectPath };", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	write: false,
} );

test( 'resolve gives a finite corner to a rectangle, a signature and a drawing with no position', () => {
	const sandbox = { window: {} };
	vm.runInNewContext( built.outputFiles[ 0 ].text, sandbox );
	const { resolve, rectPath } = sandbox.window.m;
	const page = { w: 842, h: 595, safe: 28 };
	for ( const type of [ 'rect', 'signature', 'svg', 'image' ] ) {
		const el = resolve( { type, w: 100, h: 40 }, page );
		assert.deepEqual( [ el.x, el.y ], [ 0, 0 ], type );
		assert.ok( ! rectPath( el.x, el.y, el.w, el.h ).includes( 'NaN' ), type );
	}
} );
