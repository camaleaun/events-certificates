/**
 * The name and the label of a group follow its layout: a Group, a Row, a Stack or a Grid (the default names of camaleaun/draw, `defaultName()`; docs/decisions/0061). A group has no
 * name of its own until the owner writes one; the layers, the toolbar and the Inspector show the default of its layout in the admin's language, and a group that is renamed keeps its name when
 * the layout changes.
 */
import { defaultName } from '@camaleaun/draw';

export type Arrange = 'row' | 'stack' | 'grid' | undefined;
type Translate = ( text: string ) => string;
type Named = { name?: string; arrange?: Arrange };
const same: Translate = ( text ) => text;

/** The name a group has by default for its layout (in English: Group, Row, Stack, Grid). */
export const layoutName = ( arrange?: Arrange ): string => defaultName( { type: 'group', arrange } );

/** Whether a name is the default of a layout (no name, the English one, or the one the admin's language has for it). */
export function isLayoutName( name: string | undefined, arrange: Arrange, translate: Translate = same ): boolean {
	return ! name || name === layoutName( arrange ) || name === translate( layoutName( arrange ) );
}

/** What changing the layout of a group writes: the layout, and no name when the name it had is the default of the layout it leaves. A name the owner wrote stays. */
export function withLayout( el: Named, arrange: Arrange, translate: Translate = same ): { arrange: Arrange; name?: undefined } {
	return isLayoutName( el.name, el.arrange, translate ) ? { arrange, name: undefined } : { arrange };
}

/** What a group is called where it is listed: its own name (in the admin's language when it is a stock one) or the default of its layout. */
export function groupLabel( el: Named, translate: Translate = same ): string {
	return translate( el.name || layoutName( el.arrange ) );
}

/**
 * The elements with the stock name taken off every group (they were all made with the name Group, whatever their layout): the name of a group that is the default of its layout, or Group, is no
 * name. A name that is the owner's stays; any other type is as it is.
 */
export function unnameDefaults< T extends { type: string; name?: string; arrange?: Arrange; children?: T[] } >( elements: T[], translate: Translate = same ): T[] {
	return elements.map( ( el ) => {
		if ( el.type !== 'group' ) {
			return el;
		}
		const { name, ...rest } = el;
		const stock = isLayoutName( name, el.arrange, translate ) || name === layoutName( undefined ) || name === translate( layoutName( undefined ) );
		return { ...( stock ? rest : el ), children: el.children ? unnameDefaults( el.children, translate ) : el.children } as T;
	} );
}
