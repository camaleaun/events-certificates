/**
 * The elements the inserter offers (and the palette adds): what each is called and the words it is found by. One list for both, so a new element is in both.
 */
import { __ } from '@wordpress/i18n';
import type { Insertable } from './model';

export type InsertItem = { type: Insertable; title: string; keywords: string };

export function insertItems(): InsertItem[] {
	return [
		{ type: 'text', title: __( 'Text', 'events-certificates' ), keywords: 'paragraph heading title' },
		{ type: 'line', title: __( 'Line', 'events-certificates' ), keywords: 'separator rule divider' },
		{ type: 'rect', title: __( 'Rectangle', 'events-certificates' ), keywords: 'square shape box frame' },
		{ type: 'ellipse', title: __( 'Ellipse', 'events-certificates' ), keywords: 'circle shape ring' },
		{ type: 'group', title: __( 'Group', 'events-certificates' ), keywords: 'container row stack grid layout wrapper section' },
		{ type: 'image', title: __( 'Image', 'events-certificates' ), keywords: 'logo picture png jpg' },
		{ type: 'svg', title: __( 'SVG', 'events-certificates' ), keywords: 'icon logo ornament vector path' },
		{ type: 'logo', title: __( 'Logo', 'events-certificates' ), keywords: 'logo picture community brand badge' },
		{ type: 'date-of-emission', title: __( 'Date of emission', 'events-certificates' ), keywords: 'date issue issued emission calendar' },
		{ type: 'signature', title: __( 'Signature', 'events-certificates' ), keywords: 'signer autograph sign name' },
		{ type: 'verification', title: __( 'Verification', 'events-certificates' ), keywords: 'qr code verify authenticity hint' },
	];
}
