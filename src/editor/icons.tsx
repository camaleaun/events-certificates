/**
 * The icons of the elements of a certificate (the blocks of its design: docs/decisions/0047), drawn here as the icons of the block editor are:
 * 24 x 24, a 1.5 stroke in the current color, so they sit with the WordPress icons around them (the inserter, the layers, the toolbar and the
 * sidebar). The WordPress icon library has none for a signature, a QR code with its code, or a drawing of filled paths; for the rest its icons
 * (title, square, image, code, grid) stood for an element, and these say what the element is.
 */
import { Path, Rect, SVG } from '@wordpress/components';
import { justifyBottom, justifyCenter, justifyCenterVertical, justifyLeft, justifyRight, justifyStretch, justifyStretchVertical, justifyTop } from '@wordpress/icons';
import { calendar as calendarIcon, grid as gridIcon, group as groupIcon, image as imageIcon, paragraph as paragraphIcon, row as rowIcon, separator as separatorIcon, siteLogo, square as squareIcon, stack as stackIcon } from '@wordpress/icons';
import type { Element } from './model';

const stroke = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' } as const;
const solid = { fill: 'currentColor' } as const;

const icon = ( ...children: JSX.Element[] ) => (
	<SVG xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
		{ children }
	</SVG>
);

/** A certificate template: a landscape sheet with two lines of text and a seal, with its ribbon, at its corner (docs/decisions/0104). */
export const certificateTemplate = icon(
	<Path key="a" d="M12.25 17.25H5c-.69 0-1.25-.56-1.25-1.25V7c0-.69.56-1.25 1.25-1.25h14c.69 0 1.25.56 1.25 1.25v6.25" { ...stroke } />,
	<Path key="b" d="M7 9.25h10M7 12.25h4.5" { ...stroke } />,
	<Path key="c" d="M14.75 17.25 14.25 20 16 19l1.75 1-.5-2.75" { ...stroke } />,
	<Path key="d" d="M13.5 14.75a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0z" { ...solid } />
);

/** An ellipse. */
export const ellipse = icon( <Path key="a" d="M4.75 12a7.25 5.25 0 1 0 14.5 0 7.25 5.25 0 1 0-14.5 0z" { ...stroke } /> );

/** A shape (a path): a curve between two anchors, as a pen draws it. */
export const shape = icon(
	<Path key="a" d="M6 16.5c0-6.5 5.5-9 12-9" { ...stroke } />,
	<Rect key="b" x="3.75" y="15" width="3" height="3" { ...solid } />,
	<Rect key="c" x="17.25" y="6" width="3" height="3" { ...solid } />
);

/** A drawing of paths (an SVG): a shape between the brackets of code. */
export const drawing = icon(
	<Path key="a" d="M8 7l-4.25 5L8 17M16 7l4.25 5L16 17" { ...stroke } />,
	<Path key="b" d="M12 8.25l3 3.75-3 3.75L9 12z" { ...solid } />
);

/** The place of a signature: a scribble over a line. */
export const signature = icon(
	<Path key="a" d="M4 19.25h16" { ...stroke } />,
	<Path key="b" d="M4.5 15c1.6-3.4 2.9-8.5 4.2-8.5.9 0 .3 3.7-.2 6.2-.3 1.5.4 1.6 1.2.4 1-1.5 1.8-3.4 2.9-3.4.8 0 .1 2.3.9 2.3 1.2 0 1.8-1.9 3.3-1.9 1 0 .6 1.5 1.5 1.5.9 0 1.5-1 2.2-1.6" { ...stroke } />
);

/** The QR code: its three finders and some modules. */
export const qr = icon(
	<Rect key="a" x="4.75" y="4.75" width="5.5" height="5.5" rx=".75" { ...stroke } />,
	<Rect key="b" x="13.75" y="4.75" width="5.5" height="5.5" rx=".75" { ...stroke } />,
	<Rect key="c" x="4.75" y="13.75" width="5.5" height="5.5" rx=".75" { ...stroke } />,
	<Path key="d" d="M7 7h1.25v1.25H7zM16 7h1.25v1.25H16zM7 16h1.25v1.25H7zM13.75 13.75H16v2.25h-2.25zM17.5 13.75h1.75V15.5H17.5zM13.75 17.5h1.75v1.75h-1.75zM17.25 17.25h2v2h-2z" { ...solid } />
);

/** The verification: the QR code, with the code and the hint beside it. */
export const verification = icon(
	<Rect key="a" x="4.75" y="6.75" width="6.5" height="6.5" rx=".75" { ...stroke } />,
	<Path key="b" d="M7.25 9.25h1.5v1.5h-1.5z" { ...solid } />,
	<Path key="c" d="M14 8h5.25M14 12h5.25M4.75 17h14.5" { ...stroke } />
);

/** The logo block: the core's Site Logo icon (the place where the community's picture goes). */
export const logo = siteLogo;

/** The icon of an element (its type, and the slot that makes an image the community's logo). */
/** The icon of a group by its layout: the core's Group, Row, Stack and Grid. */
export const groupIconOf = ( arrange?: string ): JSX.Element => ( { row: rowIcon, stack: stackIcon, grid: gridIcon } as Record< string, JSX.Element > )[ arrange || '' ] ?? groupIcon;

export function elementIcon( type: Element[ 'type' ] | 'logo' | 'date-of-emission', slot?: string, arrange?: string ) {
	if ( type === 'logo' || ( type === 'image' && slot === 'logo' ) ) {
		return logo;
	}
	if ( type === 'date-of-emission' || ( type === 'text' && slot === 'date-of-emission' ) ) {
		return calendarIcon;
	}
	return (
		{
			// The icons of the core blocks that are the same thing (Paragraph, Separator, Image); the others are ours.
			text: paragraphIcon,
			line: separatorIcon,
			rect: squareIcon,
			ellipse,
			path: shape,
			image: imageIcon,
			svg: drawing,
			// The icon of the core's Group block, or of its Row, Stack or Grid variation.
			group: groupIconOf( arrange ),
			signature,
			qr,
			verification,
		} as Record< string, JSX.Element >
	 )[ type ];
}

/** Cut: scissors (the icons of the block editor have none). */
export const cut = icon(
	<Path key="a" d="M7.5 15.25a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5zM7.5 4.25a2.25 2.25 0 1 0 0 4.5 2.25 2.25 0 0 0 0-4.5zM9.4 8.4l9.1 9.6M9.4 15.6l9.1-9.6" { ...stroke } />
);

/**
 * The six alignments of an element to the edge or the center of its box, as the design tools draw them: the edge (or the center line) and two
 * solid bars of different lengths that lean on it. They are not the justify icons (those are the anchor) nor the align icons of text.
 */
export const alignEdge = {
	left: icon( <Path key="a" d="M4 3.5h1.5v17H4z" { ...solid } />, <Path key="b" d="M7.5 6h12v4h-12z" { ...solid } />, <Path key="c" d="M7.5 14h7v4h-7z" { ...solid } /> ),
	centerH: icon( <Path key="a" d="M11.25 3.5h1.5v17h-1.5z" { ...solid } />, <Path key="b" d="M6 6h12v4H6z" { ...solid } />, <Path key="c" d="M8.5 14h7v4h-7z" { ...solid } /> ),
	right: icon( <Path key="a" d="M18.5 3.5H20v17h-1.5z" { ...solid } />, <Path key="b" d="M4.5 6h12v4h-12z" { ...solid } />, <Path key="c" d="M9.5 14h7v4h-7z" { ...solid } /> ),
	top: icon( <Path key="a" d="M3.5 4h17v1.5h-17z" { ...solid } />, <Path key="b" d="M6 7.5h4v12H6z" { ...solid } />, <Path key="c" d="M14 7.5h4v7h-4z" { ...solid } /> ),
	middleV: icon( <Path key="a" d="M3.5 11.25h17v1.5h-17z" { ...solid } />, <Path key="b" d="M6 6h4v12H6z" { ...solid } />, <Path key="c" d="M14 8.5h4v7h-4z" { ...solid } /> ),
	bottom: icon( <Path key="a" d="M3.5 18.5h17V20h-17z" { ...solid } />, <Path key="b" d="M6 4.5h4v12H6z" { ...solid } />, <Path key="c" d="M14 9.5h4v7h-4z" { ...solid } /> ),
};

/** The height of a text: Auto hugs its lines (two arrows that meet inside two bars), Fixed is a measure (the bars and the arrows that leave). Fill is the stretch icon of the block editor. */
export const heightMode = {
	auto: icon( <Path key="a" d="M5 4.75h14M5 19.25h14M12 8v3.5M10 10l2 2 2-2M12 16v-3.5M10 14l2-2 2 2" { ...stroke } /> ),
	fixed: icon( <Path key="a" d="M5 4.75h14M5 19.25h14M12 8.5v7M10 10.5l2-2 2 2M10 13.5l2 2 2-2" { ...stroke } /> ),
};

/** The corner of a box in each shape of a corner (the Border's menu): the top left, 24 x 24, as the icons around it. */
export const cornerShapeIcons: Record< 'round' | 'scoop' | 'bevel' | 'notch' | 'squircle', JSX.Element > = {
	round: icon( <Path key="a" d="M5 19v-7a7 7 0 0 1 7-7h7" { ...stroke } /> ),
	scoop: icon( <Path key="a" d="M5 19v-7a7 7 0 0 0 7-7h7" { ...stroke } /> ),
	bevel: icon( <Path key="a" d="M5 19v-7l7-7h7" { ...stroke } /> ),
	notch: icon( <Path key="a" d="M5 19v-7h7V5h7" { ...stroke } /> ),
	squircle: icon( <Path key="a" d="M5 19v-5c0-6.5 2.5-9 9-9h5" { ...stroke } /> ),
};

/** The anchor of an axis, as the icon of the menu of Inline and Block (and of the Fill of the Layout). */
export const anchorIcons = {
	h: { start: justifyLeft, center: justifyCenter, end: justifyRight, inset: justifyStretch },
	v: { start: justifyTop, center: justifyCenterVertical, end: justifyBottom, inset: justifyStretchVertical },
};
