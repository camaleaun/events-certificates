// A PDF as pixels, and how much two of them differ: the visual regression of the templates (templates.mjs).
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import sharp from 'sharp';

/** A PDF as a picture, 100 pixels to the inch (pdftoppm), as raw pixels and as a PNG. */
export async function raster( pdf, dir, tag ) {
	const base = join( dir, tag );
	execFileSync( 'pdftoppm', [ '-png', '-r', '100', '-singlefile', pdf, base ] );
	const png = readFileSync( `${ base }.png` );
	const { data, info } = await sharp( png ).raw().toBuffer( { resolveWithObject: true } );
	return { png, data, info };
}

/** The share of pixels that are not the same, in percent (100 when the pictures are not of the same size). */
export function diff( a, b ) {
	if ( a.info.width !== b.info.width || a.info.height !== b.info.height ) {
		return 100;
	}
	let different = 0;
	for ( let i = 0; i < a.data.length; i += a.info.channels ) {
		for ( let c = 0; c < a.info.channels; c++ ) {
			if ( a.data[ i + c ] !== b.data[ i + c ] ) {
				different++;
				break;
			}
		}
	}
	return ( different / ( a.data.length / a.info.channels ) ) * 100;
}
