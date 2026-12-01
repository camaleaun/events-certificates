/**
 * The designs the plugin ships (templates/designs/<name>.html, block markup), read the way the editor reads a file: the model as it is kept.
 */
import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = path.join( path.dirname( fileURLToPath( import.meta.url ) ), '..', '..' );
const built = await esbuild.build( {
	absWorkingDir: root,
	stdin: { contents: "export { BLOCK_OPTIONS, fromFile } from './src/editor/dialect'; export { fromMarkup } from '@camaleaun/draw';", resolveDir: root, loader: 'ts' },
	bundle: true,
	format: 'iife',
	globalName: 'reader',
	write: false,
} );
const sandbox = {};
vm.runInNewContext( built.outputFiles[ 0 ].text + ';this.reader = reader;', sandbox );
const { BLOCK_OPTIONS, fromFile, fromMarkup } = sandbox.reader;

/** A shipped design ('base' or 'basic') as the plain object the editor holds. */
export function shipped( name ) {
	const markup = readFileSync( path.join( root, 'templates/designs', `${ name }.html` ), 'utf8' );
	return JSON.parse( JSON.stringify( fromFile( fromMarkup( markup, BLOCK_OPTIONS ) ) ) );
}
