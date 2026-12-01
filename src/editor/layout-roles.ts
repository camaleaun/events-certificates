/**
 * The Layout of a row, a stack or a grid as the core's: **Justification** is the horizontal choice and **Alignment** the vertical one, whatever the orientation
 * (the core's flex layout says `justifyContent` and `verticalAlignment`). The file says them by the axis of the flow (`justify` along it, `align` across it), so in a
 * stack the horizontal choice is what the file calls `align`, and the vertical one `justify`. docs/decisions/0085.
 */
export type Arrange = 'row' | 'stack' | 'grid' | undefined;
export type Role = { key: 'justify' | 'align'; values: string[] };

const ALONG = [ 'start', 'center', 'end', 'between' ];
const ACROSS = [ 'start', 'center', 'end', 'stretch' ];

/** The key of the group and the values the Justification and the Alignment of a layout offer (null: the layout has none). */
export function layoutRoles( arrange: Arrange ): { justification: Role | null; alignment: Role | null } {
	switch ( arrange ) {
		case 'row':
			return { justification: { key: 'justify', values: ALONG }, alignment: { key: 'align', values: ACROSS } };
		case 'stack':
			return { justification: { key: 'align', values: ACROSS }, alignment: { key: 'justify', values: ALONG } };
		case 'grid':
			return { justification: null, alignment: { key: 'align', values: ACROSS } };
		default:
			return { justification: null, alignment: null };
	}
}

/** Only these are a choice of both axes (space between is along the flow only, and stretch across it only). */
const BOTH = [ 'start', 'center', 'end' ];
const keep = ( value: string | undefined ) => ( value && BOTH.includes( value ) ? value : undefined );

/**
 * The patch for another orientation (a row or a stack) that keeps what the controls say on the screen, as the core does: the horizontal choice stays
 * horizontal and the vertical one vertical, so the two keys of the file swap, and what the other axis does not offer is left out.
 */
export function orientationPatch( el: { arrange?: Arrange; justify?: string; align?: string }, to: 'row' | 'stack' ): { arrange: 'row' | 'stack'; justify: string | undefined; align: string | undefined } {
	if ( el.arrange === to ) {
		return { arrange: to, justify: el.justify, align: el.align };
	}
	return { arrange: to, justify: keep( el.align ), align: keep( el.justify ) };
}
