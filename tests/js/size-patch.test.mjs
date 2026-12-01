/**
 * The size typed in the SVG editor's Size row, as the patch of the element (src/editor/size.ts). Run: npm run test:js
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
	entryPoints: [ 'src/editor/size.ts' ],
	bundle: true,
	write: false,
	format: 'iife',
	globalName: 'size',
	alias: { '@camaleaun/draw': 'vendor/camaleaun/draw/packages/js/src/index.ts' },
} );
const sandbox = {};
vm.runInNewContext( built.outputFiles[ 0 ].text + ';this.size = size;', sandbox );
// The drawing package too: an axis written back must resolve to the box it was written from.
const drawBuilt = await esbuild.build( {
	absWorkingDir: root,
	entryPoints: [ 'vendor/camaleaun/draw/packages/js/src/index.ts' ],
	bundle: true,
	write: false,
	format: 'iife',
	globalName: 'draw',
} );
vm.runInNewContext( drawBuilt.outputFiles[ 0 ].text + ';this.draw = draw;', sandbox );
// Objects of the sandbox have its own prototypes: they are compared as the plain data they are.
const plain = ( v ) => JSON.parse( JSON.stringify( v ) );
const sizePatch = ( ...args ) => plain( sandbox.size.sizePatch( ...args ) );
const { shown } = sandbox.size;
const followed = ( ...a ) => sandbox.size.followed( ...a );
const resizeSide = ( ...a ) => plain( sandbox.size.resizeSide( ...a ) );

const page = { w: 841.89, h: 595.28, safe: 28.35 };
const at = { x: 100, y: 50, w: 96, h: 96 };

test( 'nothing is changed when there is no size or it is the one the element has', () => {
	assert.deepEqual( sizePatch( at, undefined, undefined, page ), {} );
	assert.deepEqual( sizePatch( at, 96, undefined, page ), {} );
	assert.deepEqual( sizePatch( at, 96, 96, page ), {} );
	assert.deepEqual( sizePatch( { ...at, w: 96.004, h: 95.996 }, 96, 96, page ), {} );
} );

test( 'a new size is the element\'s width and height, with no layout when it has none', () => {
	assert.deepEqual( sizePatch( at, 200, 96, page ), { w: 200, h: 96 } );
} );

test( 'a layout is made again for the box the element has now', () => {
	const layout = { h: { mode: 'start', start: '100px', size: '96px' }, v: { mode: 'start', start: '50px', size: '96px' }, ref: 'page' };
	const patch = sizePatch( { ...at, layout }, 200, 120, page );
	assert.equal( patch.w, 200 );
	assert.equal( patch.h, 120 );
	assert.equal( patch.layout.h.size, '200px' );
	assert.equal( patch.layout.v.size, '120px' );
	assert.equal( patch.layout.h.start, '100px' );
} );

test( 'the size is shown with two decimals at most', () => {
	assert.equal( shown( 96 ), 96 );
	assert.equal( shown( 372.94500732421875 ), 372.95 );
} );

const axis = ( mode, extra = {} ) => ( { mode, start: '0px', size: '96px', ...extra } );
const laid = ( h, v ) => ( { h, v, ref: 'page' } );

test( 'a size follows the other only when the ratio is kept: the height, unless only the height fills', () => {
	assert.equal( followed( at ), null );
	assert.equal( followed( { ...at, lock: 2 } ), 'h', 'No layout: the height follows.' );
	assert.equal( followed( { ...at, lock: 2, layout: laid( axis( 'start' ), axis( 'start' ) ) } ), 'h' );
	assert.equal( followed( { ...at, lock: 2, layout: laid( axis( 'start' ), axis( 'start', { size: '100%' } ) ) } ), 'w', 'Only the height fills (100%): the width follows.' );
	assert.equal( followed( { ...at, lock: 2, layout: laid( axis( 'start', { size: '100%' } ), axis( 'start', { size: '100%' } ) ) } ), null, 'Filling both keeps both.' );
} );

test( 'a width typed in the Size row changes the element, and the height follows the lock', () => {
	assert.deepEqual( resizeSide( at, 'w', 200, page ), { w: 200, h: 96 } );
	assert.deepEqual( resizeSide( { ...at, lock: 2 }, 'w', 200, page ), { w: 200, h: 100 } );
	assert.deepEqual( resizeSide( { ...at, lock: 2 }, 'h', 50, page ), { w: 100, h: 50 }, 'Locked, a height typed changes the width too.' );
	assert.deepEqual( resizeSide( at, 'h', 0, page ), {} );
	assert.deepEqual( resizeSide( at, 'w', NaN, page ), {} );
} );

test( 'the layout keeps its unit when the size is typed', () => {
	const layout = laid( { mode: 'start', start: '10%', size: '10%' }, { mode: 'start', start: '0px', size: '96px' } );
	const patch = resizeSide( { x: 84.189, y: 0, w: 84.189, h: 96, layout }, 'w', 168.378, page );
	assert.equal( patch.layout.h.size, '20%' );
	assert.equal( patch.layout.v.size, '96px' );
} );

const { alignAxis, anchorAxis, axisAt, decimalSeparator, localizedNumbers, fontSizePt, fontSizeText, fontSizeOptions, fontSizeUnit, fontSizeShown, fontSizeChange, fontSizeSlider, isCustomSize, sizePt, FONT_SIZES, unitOf, lengthIn, sizeIn, resizeSideLen, unitPatch, radiusUnit, radiusNumber, radiusFrom, radiusConvert, asPx } = sandbox.size;

test( 'a length says its unit, and a length in points is written in it', () => {
	assert.deepEqual( [ '12mm', '3.5in', '10px', '5', 'calc(1px + 1px)', '50%' ].map( unitOf ), [ 'mm', 'in', 'px', 'px', 'px', '%' ] );
	assert.equal( lengthIn( 120.472, 'mm' ), '42.5mm' );
	assert.equal( lengthIn( 90, 'in' ), '1.25in' );
	assert.equal( lengthIn( 12.345, 'px' ), '12.35px' );
	assert.equal( lengthIn( 50, '%', 200 ), '25%' );
} );

const MM = 2.83465;

test( 'changing the anchor only changes the label: the start (the edge) and the unit of the axis stay', () => {
	const prev = { mode: 'start', start: '12mm', size: '30mm' };
	const pos = 12 * MM;
	const size = 30 * MM;
	assert.deepEqual( plain( anchorAxis( 'end', pos, size, prev, 0, 842 ) ), { mode: 'end', start: '12mm', size: '30mm' }, 'the start is the edge, whatever the mode' );
	assert.deepEqual( plain( anchorAxis( 'center', pos, size, prev, 0, 842 ) ), { mode: 'center', start: '12mm', size: '30mm' } );
	assert.deepEqual( plain( anchorAxis( 'start', pos, size, { mode: 'end', start: '12mm', size: '30mm' }, 0, 842 ) ), { mode: 'start', start: '12mm', size: '30mm' } );
} );
test( 'a % axis stays a %, and what is not a plain length is written in points', () => {
	assert.deepEqual( plain( anchorAxis( 'end', 84.2, 168.4, { mode: 'start', start: '10%', size: '20%' }, 0, 842 ) ), { mode: 'end', start: '10%', size: '20%' } );
	const calc = plain( anchorAxis( 'end', 100, 96, { mode: 'start', start: 'calc(10% + 4px)', size: 'calc(10% + 4px)' }, 0, 842 ) );
	assert.match( calc.start, /px$/ );
	assert.match( calc.size, /px$/ );
} );
test( 'a drawing that says no size keeps saying none', () => {
	assert.deepEqual( plain( anchorAxis( 'end', 10, 100, { mode: 'start', start: '10px' }, 0, 842 ) ), { mode: 'end', start: '10px' } );
} );
test( 'an anchor written back resolves to the box it was written from, in every mode and box', () => {
	const box = { x: 123.4, y: 50, w: 85.04, h: 96 };
	for ( const ref of [ 'page', 'safe' ] ) {
		for ( const mode of [ 'start', 'center', 'end' ] ) {
			const origin = ref === 'safe' ? page.safe : 0;
			const total = ref === 'safe' ? page.w - page.safe * 2 : page.w;
			const axis = plain( anchorAxis( mode, box.x, box.w, { mode: 'start', start: '1mm', size: '1mm' }, origin, total ) );
			const el = { type: 'rect', x: 0, y: 0, w: 1, h: 1, layout: { ref, h: axis, v: { mode: 'start', start: '0px', size: '10px' } } };
			const out = sandbox.draw.resolve( el, page );
			// A length is written with two decimals in its unit (0.01 mm is 0.028 pt): the box comes back within 0.02 pt.
			assert.ok( Math.abs( out.x - box.x ) < 0.02 && Math.abs( out.w - box.w ) < 0.02, `${ ref } ${ mode }: ${ out.x }, ${ out.w }` );
		}
	}
} );

test( 'aligning moves the element to the side of its box and keeps its label: the start is where the edge is', () => {
	const size = 30 * MM;
	for ( const mode of [ 'start', 'center', 'end' ] ) {
		const prev = { mode, start: '12mm', size: '30mm' };
		assert.deepEqual( plain( alignAxis( 'start', size, prev, 0, 842 ) ), { mode, start: '0mm', size: '30mm' }, `${ mode }: left is 0` );
		assert.deepEqual( plain( alignAxis( 'center', size, prev, 0, 842 ) ), { mode, start: lengthIn( ( 842 - size ) / 2, 'mm' ), size: '30mm' }, `${ mode }: center` );
		assert.deepEqual( plain( alignAxis( 'end', size, prev, 0, 842 ) ), { mode, start: lengthIn( 842 - size, 'mm' ), size: '30mm' }, `${ mode }: right` );
	}
} );
test( 'an aligned axis resolves to the side it was aligned to, from any anchor and from a margin', () => {
	const w = 85.04;
	for ( const ref of [ 'page', 'safe' ] ) {
		const origin = ref === 'safe' ? page.safe : 0;
		const total = ref === 'safe' ? page.w - page.safe * 2 : page.w;
		for ( const mode of [ 'start', 'center', 'end' ] ) {
			for ( const side of [ 'start', 'center', 'end' ] ) {
				const axis = plain( alignAxis( side, w, { mode, start: '5mm', end: '5mm', size: `${ w }pt` }, origin, total ) );
				assert.equal( axis.mode, mode, 'the anchor stays' );
				const out = sandbox.draw.resolve( { type: 'rect', x: 0, y: 0, w: 1, h: 1, layout: { ref, h: axis, v: { mode: 'start', start: '0px', size: '10px' } } }, page );
				const want = side === 'start' ? origin : side === 'center' ? origin + ( total - w ) / 2 : origin + total - w;
				assert.ok( Math.abs( out.x - want ) < 0.02, `${ ref } ${ mode } ${ side }: ${ out.x } vs ${ want }` );
			}
		}
	}
} );

test( 'the size of an element is shown in the unit of its layout', () => {
	const el = { x: 0, y: 0, w: 120.472, h: 96, layout: { h: { mode: 'start', start: '0px', size: '42.5mm' }, v: { mode: 'start', start: '0px', size: '96px' } } };
	assert.deepEqual( plain( sizeIn( el, 'w' ) ), { value: 42.5, unit: 'mm' } );
	assert.deepEqual( plain( sizeIn( el, 'h' ) ), { value: 96, unit: 'px' } );
	assert.deepEqual( plain( sizeIn( { x: 0, y: 0, w: 50.25, h: 10 }, 'w' ) ), { value: 50.25, unit: 'px' }, 'no layout: points, decimals kept' );
} );

test( 'a size typed with a unit keeps the unit and the decimals, and a change of unit alone keeps the size', () => {
	const el = { x: 100, y: 50, w: 96, h: 96, layout: { h: { mode: 'start', start: '100px', size: '96px' }, v: { mode: 'start', start: '50px', size: '96px' }, ref: 'page' } };
	const typed = plain( resizeSideLen( el, 'w', '42.5mm', page ) );
	assert.equal( typed.w, 120.47 );
	assert.equal( typed.h, 96 );
	assert.equal( typed.layout.h.size, '42.5mm' );
	assert.equal( typed.layout.v.size, '96px', 'the other side keeps its own unit' );
	const unit = plain( resizeSideLen( el, 'w', '33.87mm', page ) );
	assert.equal( unit.w, undefined, 'a change of unit alone does not change the size' );
	assert.equal( unit.layout.h.size, '33.87mm' );
	const bare = plain( resizeSideLen( { x: 10, y: 10, w: 96, h: 96 }, 'h', '1.5in', page ) );
	assert.equal( bare.h, 108, 'an element with no layout gets one to keep the unit' );
	assert.equal( bare.layout.v.size, '1.5in' );
} );

test( 'another unit for a size keeps the number typed (50% to cm is 50cm), the size is the one the number and the unit say', () => {
	const el = { x: 0, y: 0, w: 96, h: 96, layout: { h: { mode: 'start', start: '0px', size: '96px' }, v: { mode: 'start', start: '0px', size: '96px' }, ref: 'page' } };
	const cm = plain( resizeSideLen( el, 'w', '96cm', page ) );
	assert.equal( cm.layout.h.size, '96cm', 'the number stays, the unit is the new one' );
	assert.ok( Math.abs( cm.w - 2721.264 ) < 0.01, 'and the box has the size they say' );
	assert.equal( plain( resizeSideLen( { ...el, layout: cm.layout, w: cm.w }, 'w', '96px', page ) ).layout.h.size, '96px', 'and back' );
	const pct = plain( resizeSideLen( el, 'w', '96%', page ) );
	assert.equal( pct.layout.h.size, '96%', '96px to % is 96%, not what 96px is of the box' );
} );

test( 'the shape of the corners is one for all, or one for each; a patch keeps the shortest form', () => {
	const { cornerPatch, cornerShapeOf } = sandbox.size;
	assert.equal( cornerPatch( undefined, 'all', 'bevel' ), 'bevel' );
	assert.equal( cornerPatch( 'bevel', 'all', 'round' ), undefined, 'round says nothing' );
	assert.deepEqual( plain( cornerPatch( undefined, 2, 'scoop' ) ), { bottomRight: 'scoop' }, 'one corner of the round ones' );
	assert.deepEqual( plain( cornerPatch( 'notch', 0, 'round' ) ), { topRight: 'notch', bottomRight: 'notch', bottomLeft: 'notch' }, 'one corner of the shape for all, the others keep it' );
	assert.equal( cornerPatch( { topLeft: 'bevel', topRight: 'bevel', bottomRight: 'bevel' }, 3, 'bevel' ), 'bevel', 'four the same are the shape for all' );
	assert.equal( cornerPatch( { bottomLeft: 'scoop' }, 3, 'round' ), undefined, 'all round again says nothing' );
	assert.deepEqual( [ cornerShapeOf( undefined, 1 ), cornerShapeOf( 'bevel', 3 ), cornerShapeOf( { topRight: 'notch' }, 1 ), cornerShapeOf( { topRight: 'notch' }, 0 ) ], [ 'round', 'bevel', 'notch', 'round' ] );
} );

test( 'the padding of a group is one number for the four sides, or the sides that are said; a patch keeps the shortest form', () => {
	const { paddingPatch, paddingSidesOf } = sandbox.size;
	assert.equal( paddingPatch( undefined, 'all', 12 ), 12 );
	assert.equal( paddingPatch( 12, 'all', 0 ), undefined, 'none says nothing' );
	assert.deepEqual( plain( paddingPatch( undefined, 'right', 4 ) ), { right: 4 }, 'one side of nothing' );
	assert.deepEqual( plain( paddingPatch( 10, 'left', 4 ) ), { top: 10, right: 10, bottom: 10, left: 4 }, 'one side of a padding for all keeps the others' );
	assert.equal( paddingPatch( { top: 10, right: 10, bottom: 10, left: 4 }, 'left', 10 ), 10, 'four the same are one number' );
	assert.deepEqual( plain( paddingPatch( { right: 4, left: 4 }, 'right', 0 ) ), { left: 4 }, 'a side set to 0 is left out' );
	assert.equal( paddingPatch( { left: 4 }, 'left', 0 ), undefined, 'all 0 says nothing' );
	assert.deepEqual( plain( paddingPatch( 5, 'top', -3 ) ), { right: 5, bottom: 5, left: 5 }, 'a negative side is 0, left out' );
	// By axis: the inline (left and right) and the block (top and bottom), as the core's padding of two fields.
	assert.deepEqual( plain( paddingPatch( undefined, 'inline', 4 ) ), { right: 4, left: 4 }, 'the inline axis is left and right' );
	assert.deepEqual( plain( paddingPatch( undefined, 'block', 6 ) ), { top: 6, bottom: 6 }, 'the block axis is top and bottom' );
	assert.deepEqual( plain( paddingPatch( { right: 4, left: 4 }, 'block', 6 ) ), { top: 6, right: 4, bottom: 6, left: 4 }, 'the other axis is kept' );
	assert.equal( paddingPatch( { right: 4, left: 4 }, 'block', 4 ), 4, 'both axes the same are one number' );
	assert.deepEqual( plain( paddingPatch( 8, 'inline', 0 ) ), { top: 8, bottom: 8 }, 'an axis set to 0 is left out' );
	assert.deepEqual( plain( paddingSidesOf( { right: 4 } ) ), { top: 0, right: 4, bottom: 0, left: 0 } );
	assert.deepEqual( plain( paddingSidesOf( 7 ) ), { top: 7, right: 7, bottom: 7, left: 7 } );
	assert.deepEqual( plain( paddingSidesOf( undefined ) ), { top: 0, right: 0, bottom: 0, left: 0 } );
} );

test( 'the reset of Inline or Block zeroes the offset of the mode the axis is in (start, center offset or end), keeping the mode and the size; it is not offered when that offset is already 0', () => {
	const { axisAtZero, axisResetPatch } = sandbox.size;
	const page = { x: 0, y: 0, w: 800, h: 600 };
	const layout = { ref: 'page', h: { mode: 'start', start: '0px' }, v: { mode: 'start', start: '0px' } };
	assert.equal( axisAtZero( false, layout, 'h', 0, 100, 800 ), true );
	assert.equal( axisAtZero( false, layout, 'h', 30, 100, 800 ), false );
	assert.deepEqual( plain( axisResetPatch( false, layout, 'h', page, 100, 800 ) ), { move: { x: 0 } } );
	assert.deepEqual( plain( axisResetPatch( false, layout, 'v', { x: 10, y: 20, w: 100, h: 100 }, 50, 600 ) ), { move: { y: 20 } }, 'in a group the start is the group\'s corner' );
	const centered = { ref: 'page', h: { mode: 'center', start: '380px', size: '100px' }, v: { mode: 'end', start: '12px', size: '40%' } };
	assert.deepEqual( plain( axisResetPatch( true, centered, 'h', page, 100, 800 ) ), { layout: { ref: 'page', h: { mode: 'center', start: '350px', size: '100px' }, v: centered.v } }, 'the center offset goes to 0: the block is centered' );
	assert.equal( plain( axisResetPatch( true, centered, 'v', page, 240, 600 ) ).layout.v.start, '360px', 'from the end: flush with the end (600 - 240)' );
	assert.equal( plain( axisResetPatch( true, { ...layout, h: { mode: 'start', start: '12px', size: '50px' } }, 'h', page, 50, 800 ) ).layout.h.start, '0px' );
	assert.equal( axisAtZero( true, centered, 'h', 0, 100, 800 ), false, 'a center offset of 30px' );
	assert.equal( axisAtZero( true, { ...centered, h: { mode: 'center', start: '350px', size: '100px' } }, 'h', 0, 100, 800 ), true, 'centered at 0: nothing to reset' );
	assert.equal( axisAtZero( true, { ...centered, v: { mode: 'end', start: '360px', size: '240px' } }, 'v', 0, 240, 600 ), true, 'flush with the end' );
	for ( const zero of [ '0px', '0%', '0mm', '0' ] ) {
		assert.equal( axisAtZero( true, { ...layout, h: { mode: 'start', start: zero } }, 'h', 0, 100, 800 ), true, zero );
	}
} );
test( 'resizing a block keeps the offset of its mode: the start is written again (the center offset and the end stay, the block grows on both sides of the center or toward the start)', () => {
	const { resizeSide, resizeSideLen } = sandbox.size;
	const pg = { w: 800, h: 600, safe: 0 };
	const at = ( h, v, box ) => ( { x: 0, y: 0, w: 100, h: 100, ...box, layout: { ref: 'page', h, v } } );
	const start = { mode: 'start', start: '20px', size: '100px' };
	// From the center: 30 px from the center (start 380), 100 wide; made 200 wide the offset is still 30: the start is 330.
	assert.deepEqual( plain( resizeSide( at( { mode: 'center', start: '380px', size: '100px' }, start, { x: 380, y: 20 } ), 'w', 200, pg ).layout.h ), { mode: 'center', start: '330px', size: '200px' } );
	// From the end: 30 px from the end (start 670); 200 wide the end stays: the start is 570.
	assert.deepEqual( plain( resizeSide( at( { mode: 'end', start: '670px', size: '100px' }, start, { x: 670, y: 20 } ), 'w', 200, pg ).layout.h ), { mode: 'end', start: '570px', size: '200px' } );
	// From the start: the start stays.
	assert.deepEqual( plain( resizeSide( at( start, start, { x: 20, y: 20 } ), 'w', 200, pg ).layout.h ), { mode: 'start', start: '20px', size: '200px' } );
	// Block: the same on the vertical axis, and the other axis is not touched.
	const vert = plain( resizeSide( at( start, { mode: 'center', start: '280px', size: '100px' }, { x: 20, y: 280 } ), 'h', 250, pg ) );
	assert.deepEqual( vert.layout.v, { mode: 'center', start: '205px', size: '250px' } );
	assert.deepEqual( vert.layout.h, start );
	// A size in %: the unit stays and the offset of the center too (100 from the center of 800: start 300 + 200 - 400).
	const pct = plain( resizeSideLen( at( { mode: 'center', start: '300px', size: '50%' }, start, { x: 300, w: 400 } ), 'w', '25%', pg ) );
	assert.deepEqual( pct.layout.h, { mode: 'center', start: '400px', size: '25%' } );
} );
test( 'a corner radius may be in rem (16 points each): the unit is the file\'s; changing the unit keeps the number', () => {
	assert.deepEqual( [ radiusUnit( '2rem' ), radiusUnit( '1.5REM' ), radiusUnit( '25%' ), radiusUnit( 12 ), radiusUnit( undefined ) ], [ 'rem', 'rem', '%', 'px', 'px' ] );
	assert.deepEqual( [ radiusNumber( '1.5rem' ), radiusNumber( '25%' ), radiusNumber( 12 ), radiusNumber( undefined ) ], [ 1.5, 25, 12, 0 ] );
	assert.equal( radiusFrom( 2, 'rem' ), '2rem' );
	assert.equal( radiusFrom( -1, 'rem' ), '0rem', 'no less than 0' );
	assert.equal( radiusFrom( 50, 'rem' ), '50rem', '50% to rem is 50rem: the number stays' );
	assert.equal( radiusFrom( 24, 'rem' ), '24rem' );
	assert.equal( radiusFrom( 80, '%' ), '50%', 'no more than 50%' );
	assert.equal( radiusFrom( 120, '%' ), '50%', 'px to %: the number stays, and the corner is at most half the side' );
	assert.equal( radiusFrom( 12, 'px' ), 12 );
	assert.equal( radiusFrom( 0.5, 'px' ), 0.5, '0.5rem to px is 0.5' );
} );


test( 'the box of a line moves or stretches its two ends and keeps the way it goes', () => {
	const patch = ( ...a ) => plain( sandbox.size.lineBoxPatch( ...a ) );
	const line = { x1: 100, y1: 50, x2: 300, y2: 50 };
	assert.deepEqual( patch( line, 'x', 120 ), { x1: 120, x2: 320 }, 'X moves both ends' );
	assert.deepEqual( patch( line, 'y', 80 ), { y1: 80, y2: 80 } );
	assert.deepEqual( patch( line, 'w', 150 ), { x2: 250 }, 'the width stretches the right end' );
	assert.deepEqual( patch( { x1: 300, y1: 50, x2: 100, y2: 50 }, 'w', 150 ), { x1: 250 }, 'a line drawn from right to left keeps its left end' );
	assert.deepEqual( patch( { x1: 10, y1: 90, x2: 40, y2: 20 }, 'h', 30 ), { y1: 50 }, 'and one that goes up' );
	assert.deepEqual( patch( line, 'w', -5 ), { x2: 100 }, 'no negative width' );
} );

test( 'a side of an SVG left empty says no size: the layout has none there, and only that side', () => {
	const svg = { type: 'svg', vw: 24, vh: 12, x: 100, y: 50, w: 96, h: 96, layout: { ref: 'page', h: { mode: 'start', start: '100px', size: '96px' }, v: { mode: 'start', start: '50px', size: '96px' } } };
	const cleared = plain( sandbox.size.clearSizePatch( svg, 'w', page ) );
	assert.equal( cleared.layout.h.size, undefined );
	assert.equal( cleared.layout.h.start, '100px', 'the place is kept' );
	assert.equal( cleared.layout.v.size, '96px', 'the other side keeps its size' );
	const empty = { ...svg, layout: cleared.layout };
	assert.equal( sandbox.size.sizeEmpty( empty, 'w' ), true );
	assert.equal( sandbox.size.sizeEmpty( empty, 'h' ), false );
	assert.equal( sandbox.size.sizeEmpty( { ...empty, type: 'rect' }, 'w' ), false, 'only a drawing has a size of its own' );
	// Typing the height makes the layout again with both sizes: the width, which said none, keeps saying none.
	const typed = plain( sandbox.size.keepEmpty( empty, { layout: { ...svg.layout } }, 'h' ) );
	assert.equal( typed.layout.h.size, undefined );
	assert.equal( typed.layout.v.size, '96px' );
	// With no layout an SVG gets one that says no size on the side.
	const loose = plain( sandbox.size.clearSizePatch( { type: 'svg', vw: 24, vh: 12, x: 10, y: 20, w: 96, h: 96 }, 'h', page ) );
	assert.equal( loose.layout.v.size, undefined );
	assert.ok( loose.layout.h.size, 'the other side says what it is' );
} );


test( 'a font size typed with decimals keeps them, in points with up to eight', () => {
	assert.equal( fontSizePt( '12.5px' ), 12.5 );
	assert.equal( fontSizePt( '9.75px' ), 9.75 );
	assert.equal( fontSizePt( '12.1234' ), 12.1234, 'no unit: the unit given, points by default' );
	assert.equal( fontSizePt( '12.123456789' ), 12.12345679, 'eight decimals at most' );
	assert.equal( fontSizePt( '12,5' ), 12.5, 'a comma is a decimal point' );
	assert.equal( fontSizePt( '4.4mm' ), 12.47246 );
	assert.equal( fontSizePt( '0.5in' ), 36 );
	assert.equal( fontSizePt( '9.5', 'px' ), 9.5, 'the unit of the field when the text has none' );
	assert.equal( fontSizePt( '12', 'mm' ), 34.0158 );
	assert.equal( fontSizePt( '0.2' ), 1, 'at least 1 px' );
	assert.equal( fontSizePt( '5000' ), 1000, 'at most 1000 pt (what a file may say)' );
	assert.equal( fontSizePt( '' ), undefined );
	assert.equal( fontSizePt( 'abc' ), undefined );
} );

test( 'a font size is shown in its unit with up to eight decimals and no zeros at the end', () => {
	assert.equal( fontSizeText( 12.5, 'px' ), '12.5px' );
	assert.equal( fontSizeText( 12.5000, 'px' ), '12.5px' );
	assert.equal( fontSizeText( 12, 'px' ), '12px' );
	assert.equal( fontSizeText( 9.75, 'px' ), '9.75px' );
	assert.equal( fontSizeText( 12.3456, 'px' ), '12.3456px' );
	assert.equal( fontSizeText( 12.12345679, 'px' ), '12.12345679px' );
	assert.equal( fontSizeText( 12.47246, 'mm' ), '4.4mm' );
	assert.equal( fontSizeText( 72, 'in' ), '1in' );
	assert.equal( fontSizeText( 12.5, 'px' ), '12.5px' );
} );

test( 'a font size is points or a length: the unit is in the value, and shown as it was written', () => {
	assert.equal( sizePt( 12.5 ), 12.5 );
	assert.equal( sizePt( '4.4mm' ), 12.47246 );
	assert.equal( sizePt( undefined ), 16 );
	assert.equal( fontSizeUnit( '4.4mm' ), 'mm' );
	assert.equal( fontSizeUnit( '0.5in' ), 'in' );
	assert.equal( fontSizeUnit( '16px' ), 'px' );
	for ( const pointsOrNot of [ 12.5, '12px', '12', undefined, null, 'abc', '2em' ] ) {
		assert.equal( fontSizeUnit( pointsOrNot ), 'px', String( pointsOrNot ) );
	}
	assert.equal( fontSizeShown( '4.4mm' ), '4.4mm', 'as it was written: no drift from points' );
	assert.equal( fontSizeShown( '4.40mm' ), '4.4mm', 'no zeros at the end' );
	assert.equal( fontSizeShown( 12.5 ), '12.5px' );
	assert.equal( fontSizeShown( 12.47246 ), '12.47246px' );
	assert.equal( isCustomSize( 14 ), false, 'a size of the list' );
	assert.equal( isCustomSize( '14px' ), false );
	assert.equal( isCustomSize( 12.5 ), true );
	assert.equal( isCustomSize( '4.4mm' ), true, 'a unit that is not points' );
	assert.ok( FONT_SIZES.includes( 14 ) && ! FONT_SIZES.includes( 13 ) );
} );

test( 'typing in the field makes the value of the size: points are a number, any other unit a length; a unit change keeps the size', () => {
	assert.equal( fontSizeChange( '12.50', 14, 'px' ), 12.5, 'points: a number, no zeros at the end' );
	assert.equal( fontSizeChange( '12.123456789', 14, 'px' ), 12.12345679 );
	assert.equal( fontSizeChange( '4.4', '5mm', 'mm' ), '4.4mm', 'in the unit of the field: a length, as typed' );
	assert.equal( fontSizeChange( '4.12345678mm', '5mm', 'mm' ), '4.12345678mm', 'what is typed is what is kept' );
	assert.equal( fontSizeChange( '14mm', 14, 'px' ), '14mm', 'the control says the number in the new unit: the number is kept' );
	assert.equal( fontSizeChange( '12px', '5mm', 'mm' ), 12, 'back to px: a number again, the number is kept' );
	assert.equal( fontSizeChange( '16in', 14, 'px' ), '13.88888889in', 'a unit that makes it more than 1000 points is cut to 1000 points' );
	assert.equal( fontSizeChange( '0.01in', 14, 'px' ), '0.01388889in', 'or less than 1 point is cut to 1 point' );
	assert.equal( fontSizeChange( '12.5px', 14, 'px' ), 12.5, 'px is the unit of the field: the number as typed' );
	assert.equal( fontSizeChange( '12.5pt', 14, 'px' ), 12.5, 'a size typed in pt is read as px (a pixel is a point here)' );
	assert.equal( fontSizeChange( '0.1', 14, 'px' ), 1, 'at least 1 px' );
	assert.equal( fontSizeChange( '5000', 14, 'px' ), 1000, 'at most 1000 px' );
	assert.equal( fontSizeChange( '', 14, 'px' ), undefined );
	assert.equal( fontSizeChange( '14px', 14, 'px' ), undefined, 'nothing changed' );
	assert.equal( fontSizeChange( '5mm', '5mm', 'mm' ), undefined );
	assert.equal( fontSizeChange( 'abc', 14, 'px' ), undefined );
} );

test( 'the slider of a font size goes by the unit: tenths, hundredths for the big units', () => {
	const slider = ( unit ) => { const s = fontSizeSlider( unit ); return [ s.min, s.max, s.step ]; };
	assert.deepEqual( slider( 'px' ), [ 1, 100, 0.1 ] );
	assert.deepEqual( slider( 'px' ), [ 1, 100, 0.1 ] );
	assert.deepEqual( slider( 'mm' ), [ 0.35, 35.28, 0.1 ] );
	assert.deepEqual( slider( 'in' ), [ 0.01, 1.39, 0.01 ] );
} );

test( 'a length is shown with the decimal separator of the language: a comma in pt-BR, a dot in English', () => {
	assert.equal( decimalSeparator( 'pt-BR' ), ',' );
	assert.equal( decimalSeparator( 'en-US' ), '.' );
	assert.equal( decimalSeparator( 'de' ), ',' );
	assert.equal( decimalSeparator( 'not a language' ), '.', 'an unknown language is English' );
	assert.equal( localizedNumbers( '8.47mm', 'pt-BR' ), '8,47mm' );
	assert.equal( localizedNumbers( '8.47mm', 'en-US' ), '8.47mm' );
	assert.equal( localizedNumbers( '1.25in', 'es-ES' ), '1,25in' );
	assert.equal( localizedNumbers( '297mm', 'pt-BR' ), '297mm', 'a whole number has none' );
	assert.equal( localizedNumbers( '3.5.2 x', 'pt-BR' ), '3,5,2 x', 'only digits around a dot are a decimal' );
	assert.equal( localizedNumbers( 'A4. Landscape', 'pt-BR' ), 'A4. Landscape', 'a sentence is left as it is' );
} );

test( 'the list of font sizes starts with Default (no size: it is drawn at 14 pt), then the sizes of the list with no hint, and the size that is not in it', () => {
	const labels = { default: 'Default', custom: 'Custom' };
	const names = ( o ) => plain( o.options.map( ( x ) => x.name ) );
	const none = fontSizeOptions( undefined, labels );
	assert.equal( none.selected, 'default' );
	assert.deepEqual( names( none ), [ 'Default', '8 px', '10 px', '12 px', '14 px', '16 px', '18 px', '24 px', '32 px', '42 px' ] );
	assert.ok( none.options.every( ( x ) => x.hint === undefined ), 'no hint' );
	assert.equal( fontSizeOptions( 14, labels ).selected, '14', 'a size of the list that is said is that size, not the default' );
	assert.equal( fontSizeOptions( '14px', labels ).selected, '14' );
	const custom = fontSizeOptions( 12.5, labels );
	assert.equal( custom.selected, 'custom' );
	assert.equal( names( custom )[ 1 ], 'Custom', 'after Default' );
	assert.equal( fontSizeOptions( '4.4mm', labels ).selected, 'custom' );
	assert.equal( fontSizeOptions( 14, labels ).options.some( ( x ) => x.key === 'custom' ), false );
} );

test( 'a length in pt is shown in px: the lists of units have no pt, and a pixel is a point here', () => {
	assert.equal( asPx( '60.94pt' ), '60.94px' );
	assert.equal( asPx( 'calc(100% - 40pt)' ), 'calc(100% - 40px)' );
	assert.equal( asPx( '4.4mm' ), '4.4mm' );
	assert.equal( unitOf( '12pt' ), 'px' );
	assert.equal( unitOf( '12' ), 'px' );
} );

test( 'Inline and Block show the position from the anchor (the page, or the safe margin) and keep the page position', () => {
	const { positionIn, positionFrom } = sandbox.size;
	const safe = { x: 28.35, y: 28.35, w: 785, h: 538 };
	const page = { x: 0, y: 0, w: 842, h: 595 };
	assert.deepEqual( plain( positionIn( { x: 100, y: 50 }, page ) ), { x: 100, y: 50 }, 'the page: as it is' );
	assert.deepEqual( plain( positionIn( { x: 100, y: 50 }, safe ) ), { x: 71.65, y: 21.65 }, 'the margin: what is left of it' );
	assert.deepEqual( plain( positionFrom( { x: 71.65 }, safe ) ), { x: 100 }, 'typed from the margin, the page position is kept' );
	assert.deepEqual( plain( positionFrom( { y: 21.65 }, safe ) ), { y: 50 } );
	assert.deepEqual( plain( positionFrom( { x: 10, y: 20 }, page ) ), { x: 10, y: 20 } );
} );

test( 'what is typed in Inline or Block is the offset of the mode, in px: the box (move) for a block with no layout from the start, the start of the axis otherwise; a percentage is nothing', () => {
	const { typedPatch } = sandbox.size;
	const page = { x: 0, y: 0, w: 800, h: 600 };
	const layout = { ref: 'page', h: { mode: 'start', start: '0px' }, v: { mode: 'start', start: '0px' } };
	assert.deepEqual( plain( typedPatch( false, layout, 'h', '12', page, 100, 800 ) ), { move: { x: 12 } }, 'no layout, from the start: the box moves' );
	assert.deepEqual( plain( typedPatch( false, layout, 'v', '20px', { x: 0, y: 10, w: 1, h: 1 }, 50, 600 ) ), { move: { y: 30 } } );
	assert.equal( typedPatch( false, layout, 'h', '10%', page, 100, 800 ), null, 'a percentage is not an offset' );
	const center = { ref: 'page', h: { mode: 'center', start: '350px', size: '100px' }, v: layout.v };
	assert.equal( plain( typedPatch( true, center, 'h', '30', page, 100, 800 ) ).layout.h.start, '380px', '30 px from the center is the start 380' );
	const end = { ref: 'page', h: { mode: 'end', start: '700px', size: '100px' }, v: layout.v };
	assert.equal( plain( typedPatch( true, end, 'h', '30', page, 100, 800 ) ).layout.h.start, '670px', '30 px from the end is the start 670' );
	assert.equal( plain( typedPatch( true, { ...layout, h: { mode: 'start', start: '5px', size: '100px' } }, 'h', '40', page, 100, 800 ) ).layout.h.start, '40px' );
} );
test( 'Fill only makes the width or the height 100% of the box (the block starts at the start of it); it is a Fill when the size is 100% from the start', () => {
	const { fillAxis, isFilled } = sandbox.size;
	const axis = { mode: 'start', start: '100px', size: '96px' };
	const filled = plain( fillAxis( axis, 28.35, 785 ) );
	assert.equal( filled.mode, 'start' );
	assert.equal( filled.size, '100%' );
	assert.equal( parseFloat( filled.start ), 0, 'at the start of the box' );
	assert.equal( isFilled( filled ), true );
	assert.equal( isFilled( axis ), false );
	assert.equal( isFilled( { mode: 'start', start: '10px', size: '100%' } ), false, 'with an offset it is not a Fill' );
	assert.equal( isFilled( { mode: 'end', end: '0px', size: '100%' } ), true, 'anchored to the end with no offset fills as well' );
	assert.equal( isFilled( undefined ), false );
	const fromEnd = plain( fillAxis( { mode: 'end', end: '20px', size: '50px' }, 0, 842 ) );
	assert.equal( fromEnd.size, '100%' );
	assert.equal( isFilled( fromEnd ), true );
} );

test( 'a width or a height typed in % is a share of the box it is placed in (the page, or the safe margin) and is shown as that share', () => {
	const pg = { w: 800, h: 600, safe: 0 };
	const el = { x: 0, y: 0, w: 100, h: 50 };
	const typed = plain( resizeSideLen( el, 'w', '50%', pg ) );
	assert.equal( typed.w, 400 );
	assert.equal( typed.layout.h.size, '50%' );
	const next = { ...el, ...typed };
	assert.deepEqual( plain( sizeIn( next, 'w', pg ) ), { value: 50, unit: '%' } );
	assert.deepEqual( plain( sizeIn( next, 'h', pg ) ), { value: 50, unit: 'px' }, 'the other side keeps its own unit' );
	const margin = { w: 800, h: 600, safe: 50 };
	const inMargin = plain( resizeSideLen( { ...el, layout: { h: { mode: 'start', start: '0px', size: '100px' }, v: { mode: 'start', start: '0px', size: '50px' }, ref: 'safe' } }, 'w', '100%', margin ) );
	assert.equal( inMargin.w, 700, '100% of the margin box' );
	assert.equal( plain( resizeSideLen( { ...el }, 'w', '400%', pg ) ).layout.h.size, '400%', 'a change of unit alone keeps the number' );
} );

test( 'applying the lengths a drawing says: each side its own, with its unit; a side that says none is cleared (auto: the viewBox decides)', () => {
	const svg = { type: 'svg', vw: 24, vh: 24, x: 100, y: 50, w: 96, h: 96 };
	// Neither side says a length: both are cleared, as the Reset of Dimensions does, and the place is kept.
	const none = plain( sandbox.size.drawnLengthsPatch( svg, undefined, undefined, page ) );
	assert.equal( none.layout.h.size, undefined, 'no width said' );
	assert.equal( none.layout.v.size, undefined, 'no height said' );
	assert.equal( none.layout.h.start, '100px', 'the place is kept' );
	// A length keeps its unit: 30mm is written as 30mm, not as pixels.
	const mm = plain( sandbox.size.drawnLengthsPatch( svg, '30mm', '15mm', page ) );
	assert.equal( mm.layout.h.size, '30mm' );
	assert.equal( mm.layout.v.size, '15mm' );
	assert.ok( Math.abs( mm.w - 30 * 2.83465 ) < 0.02, 'and it is as wide as that' );
	// With the aspect ratio locked (a new SVG has it) the two sides still say what the code said: the ratio follows them.
	const locked = plain( sandbox.size.drawnLengthsPatch( { ...svg, lock: 1 }, '117px', '57px', page ) );
	assert.equal( locked.layout.h.size, '117px' );
	assert.equal( locked.layout.v.size, '57px' );
	assert.equal( locked.w, 117 );
	assert.equal( locked.h, 57 );
	assert.ok( Math.abs( locked.lock - 117 / 57 ) < 1e-6, 'the locked ratio is the one they make' );
	// A side that says none stays none when the other is set (the layout is made again with both sizes otherwise), and the locked ratio is the viewBox's then.
	const auto = plain( sandbox.size.drawnLengthsPatch( { ...svg, vw: 24, vh: 12, lock: 1, layout: { ref: 'page', h: { mode: 'start', start: '100px', size: '96px' }, v: { mode: 'start', start: '50px', size: '96px' } } }, undefined, '40px', page ) );
	assert.equal( auto.layout.h.size, undefined, 'the width says none' );
	assert.equal( auto.layout.v.size, '40px' );
	assert.equal( auto.lock, undefined, 'only the height said: the ratio is not locked (the height of a locked ratio follows the width)' );
	assert.equal( plain( sandbox.size.drawnLengthsPatch( { ...svg, vw: 24, vh: 12, lock: 1 }, '60px', undefined, page ) ).lock, 2, 'only the width said: the height follows it, with the viewBox ratio' );
	assert.equal( plain( sandbox.size.drawnLengthsPatch( { ...svg, vw: 24, vh: 12, lock: 1 }, undefined, undefined, page ) ).lock, 2, 'no side: the viewBox ratio' );
	// Each side is its own: a width and no height.
	const half = plain( sandbox.size.drawnLengthsPatch( svg, '60px', undefined, page ) );
	assert.equal( half.layout.h.size, '60px' );
	assert.equal( half.layout.v.size, undefined );
	// A percentage is a share of the page (a Fill when it is 100%).
	const fill = plain( sandbox.size.drawnLengthsPatch( svg, '100%', undefined, page ) );
	assert.equal( fill.layout.h.size, '100%' );
	assert.equal( fill.layout.v.size, undefined );
} );

test( 'an inset (the same distance from both edges): chosen from a block it centers it, and the size is the box less the start twice, in px', () => {
	const { anchorAxis } = sandbox.size;
	// A block 100 wide centered in 800: the distance from both edges is 350.
	assert.deepEqual( plain( anchorAxis( 'inset', 350, 100, { mode: 'center', start: '350px', size: '100px' }, 0, 800 ) ), { mode: 'inset', start: '350px', size: '100px' } );
	// A block at the start 30 wide 100: the inset keeps it centered too (it was centered by being chosen), never negative.
	assert.deepEqual( plain( anchorAxis( 'inset', 30, 800, { mode: 'start', start: '0px', size: '800px' }, 0, 800 ) ), { mode: 'inset', start: '0px', size: '100%' } );
	// From an inset to another mode: the size is the one it has, in px.
	assert.deepEqual( plain( anchorAxis( 'start', 16, 810, { mode: 'inset', start: '16px', size: 'calc(100% - 32px)' }, 0, 842 ) ), { mode: 'start', start: '16px', size: '810px' } );
} );

test( 'the width typed in an inset keeps the block centered and an inset (the distance is what is left over, halved)', () => {
	const pg = { w: 842, h: 595, safe: 0 };
	const el = { x: 16, y: 0, w: 810, h: 10, layout: { ref: 'page', h: { mode: 'inset', start: '16px', size: 'calc(100% - 32px)' }, v: { mode: 'start', start: '0px', size: '10px' } } };
	const out = sizePatch( el, 700, 10, pg );
	assert.deepEqual( out.layout.h, { mode: 'inset', start: '71px', size: '700px' } );
	assert.deepEqual( out.layout.v, el.layout.v );
} );

test( 'aligning an inset: center does nothing, the start and the end make it from the start or from the end', () => {
	const { alignAxis } = sandbox.size;
	const inset = { mode: 'inset', start: '16px', size: 'calc(100% - 32px)' };
	assert.deepEqual( plain( alignAxis( 'center', 810, inset, 0, 842 ) ), inset );
	assert.deepEqual( plain( alignAxis( 'start', 810, inset, 0, 842 ) ), { mode: 'start', start: '0px', size: '810px' } );
	assert.deepEqual( plain( alignAxis( 'end', 810, inset, 0, 842 ) ), { mode: 'end', start: '32px', size: '810px' } );
} );

test( 'the offset typed in an inset is the distance, and the reset fills (100%)', () => {
	const { typedPatch, axisResetPatch, axisAtZero } = sandbox.size;
	const layout = { ref: 'page', h: { mode: 'inset', start: '16px', size: 'calc(100% - 32px)' }, v: { mode: 'start', start: '0px', size: '10px' } };
	assert.deepEqual( plain( typedPatch( true, layout, 'h', '40', { x: 0, y: 0 }, 810, 842 ) ).layout.h, { mode: 'inset', start: '40px', size: '762px' } );
	assert.deepEqual( plain( axisResetPatch( true, layout, 'h', { x: 0, y: 0 }, 810, 842 ) ).layout.h, { mode: 'inset', start: '0px', size: '100%' } );
	assert.equal( axisAtZero( true, layout, 'h', 16, 810, 842 ), false );
	assert.equal( axisAtZero( true, { ...layout, h: { mode: 'inset', start: '0px', size: '100%' } }, 'h', 0, 842, 842 ), true );
} );

test( 'an inset resolves to the box less the distance on both sides, in the page and in a group', () => {
	const pg = { w: 842, h: 595, safe: 0 };
	const inset = { mode: 'inset', start: '16px', size: 'calc(100% - 32px)' };
	const onPage = sandbox.draw.resolve( { type: 'rect', x: 0, y: 0, w: 1, h: 1, layout: { ref: 'page', h: inset, v: { mode: 'start', start: '0px', size: '10px' } } }, pg );
	assert.deepEqual( [ onPage.x, onPage.w ], [ 16, 810 ] );
	const inGroup = sandbox.draw.resolve( { type: 'rect', x: 0, y: 0, w: 1, h: 1, layout: { ref: 'parent', h: inset, v: { mode: 'start', start: '0px', size: '10px' } } }, pg, { x: 0, y: 0, w: 300, h: 200 } );
	assert.deepEqual( [ inGroup.x, inGroup.w ], [ 16, 268 ] );
} );
