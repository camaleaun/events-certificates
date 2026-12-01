/**
 * Where the toolbar of an element goes, always near it and inside the page (docs/decisions/0062): above the element when the page has room for it
 * there, else inside the element at its top. The toolbar is as wide and tall as `size` says (it is measured once, not every time).
 */

export type Box = { left: number; top: number; right: number; bottom: number };
export type Size = { w: number; h: number };

/** The top of the toolbar: above the element if that is still in the page, else just inside the top of the element (or of the page). */
export function toolbarTop( el: Pick< Box, 'top' | 'bottom' >, page: Box, size: Size, gap: number ): number {
	const above = el.top - gap - size.h;
	if ( above >= page.top ) {
		return Math.min( above, page.bottom - size.h );
	}
	return Math.min( Math.max( el.top, page.top ) + gap, Math.max( page.top, page.bottom - size.h ) );
}

/** The left of the toolbar: at the left of the element, kept inside the page. */
export function toolbarLeft( el: Pick< Box, 'left' | 'right' >, page: Box, size: Size ): number {
	return Math.max( page.left, Math.min( el.left, page.right - size.w ) );
}

/** The toolbar of a block is about this big (it only has to be close: the page keeps it inside). */
export const TOOLBAR_SIZE: Size = { w: 360, h: 50 };
export const TOOLBAR_GAP = 12;

/**
 * A point for a Popover to hang the toolbar from (placement bottom-start, no flipping): where the toolbar's top left goes for the element, inside the
 * page it is drawn in (the sheet of the canvas).
 */
export function toolbarAnchor( anchor: globalThis.Element ) {
	return {
		contextElement: anchor,
		getBoundingClientRect: () => {
			const el = anchor.getBoundingClientRect();
			// A text being edited is an HTML field inside the svg (no ownerSVGElement): the svg is found by going up.
			const svg = ( anchor as SVGElement ).ownerSVGElement ?? anchor.closest( 'svg' );
			const sheet = svg?.querySelector( '.evcert-sheet' )?.getBoundingClientRect() ?? el;
			const page: Box = { left: sheet.left, top: sheet.top, right: sheet.right, bottom: sheet.bottom };
			return new DOMRect( toolbarLeft( el, page, TOOLBAR_SIZE ), toolbarTop( el, page, TOOLBAR_SIZE, TOOLBAR_GAP ), 0, 0 );
		},
	};
}
