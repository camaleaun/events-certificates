/**
 * Text with fields as chips (like Google Sheets' custom date format input):
 * free text between chips, chips inserted from a menu, each chip with its own
 * options (a date's format), Bold/Italic from buttons or ⌘B/⌘I. The value is a
 * list of runs; copying says them as text (`Dear [name], *welcome*`) and pasting reads that
 * text back (rich.ts, docs/decisions/0054).
 */
import { Button, Dropdown, MenuGroup, MenuItem, Popover, SelectControl, TextControl } from '@wordpress/components';
import { useEffect, useId, useLayoutEffect, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { fieldValue, type Insertable, type Run } from './model';
import { BLOCKS, fieldsInRuns, runsFromText, textFromRuns } from './rich';
import { fieldsAt, matchFields, optionId, resultsMessage, shownBlocks, slashAt, withoutTrigger } from './slash';
import SlashList from './autocomplete';
import { speak } from '@wordpress/a11y';
import { elementIcon } from './icons';
import type { InsertItem } from './inserter-items';

/** Fields with an editable preview value (same list as the Certificate tab's Preview data). */
const PREVIEW_KEYS = [ 'name', 'event', 'location', 'hours', 'role', 'details', 'signer_name', 'signer_role' ];

/**
 * group 'text': a standard text (the title, "This is to certify that"…), shown
 * as a chip with its words; the words come from the translation in the
 * language the certificate is shown in (Render\phrases() in PHP).
 */
export type FieldInfo = { label: string; group?: 'text'; formats?: { key: string; label: string }[] };

export function fields(): Record< string, FieldInfo > {
	const dateFormats = [
		{ key: 'site', label: __( 'Site default', 'events-certificates' ) },
		{ key: 'long', label: __( 'Long (5 November 2026)', 'events-certificates' ) },
		{ key: 'medium', label: __( 'Medium (5 Nov 2026)', 'events-certificates' ) },
		{ key: 'short', label: __( 'Short (05/11/2026)', 'events-certificates' ) },
		{ key: 'month', label: __( 'Month and year', 'events-certificates' ) },
		{ key: 'iso', label: __( 'ISO (2026-11-05)', 'events-certificates' ) },
	];
	return {
		name: { label: __( 'Participant name', 'events-certificates' ) },
		event: { label: __( 'Event', 'events-certificates' ) },
		community: { label: __( 'Community', 'events-certificates' ) },
		speakers: { label: __( 'Speakers', 'events-certificates' ) },
		event_time: { label: __( 'Event time', 'events-certificates' ) },
		event_link: { label: __( 'Event link', 'events-certificates' ) },
		issued_on: { label: __( 'Issued on (date)', 'events-certificates' ) },
		location: { label: __( 'Location', 'events-certificates' ) },
		event_date: { label: __( 'Event date', 'events-certificates' ), formats: dateFormats },
		issued_date: { label: __( 'Date of issue', 'events-certificates' ), formats: dateFormats },
		hours: {
			label: __( 'Workload', 'events-certificates' ),
			formats: [
				{ key: 'long', label: __( '8 hours', 'events-certificates' ) },
				{ key: 'short', label: __( '8h', 'events-certificates' ) },
			],
		},
		role: { label: __( 'Role', 'events-certificates' ) },
		details: { label: __( 'Details (talk title)', 'events-certificates' ) },
		signer_name: { label: __( 'Signer name', 'events-certificates' ) },
		signer_role: { label: __( 'Signer role', 'events-certificates' ) },
		code: { label: __( 'Certificate code', 'events-certificates' ) },
		verify_url: { label: __( 'Verification address', 'events-certificates' ) },
		document: { label: __( 'Document (masked)', 'events-certificates' ) },
		day: { label: __( 'Days', 'events-certificates' ) },
		table: { label: __( 'Table', 'events-certificates' ) },
		sessions: { label: __( 'Talks attended', 'events-certificates' ) },
		declaration_statement: { label: __( 'Declaration statement', 'events-certificates' ) },
		activities: { label: __( 'Activities', 'events-certificates' ) },
		declaration_title: { label: __( 'Declaration of participation', 'events-certificates' ), group: 'text' },
		declaration_note: { label: __( 'Activities and workload declared by the participant. The event confirms only their presence on each day; sessions are chosen freely and are not checked one by one.', 'events-certificates' ), group: 'text' },
		band_text: { label: __( 'Band text', 'events-certificates' ), group: 'text' },
		took_part_text: { label: __( 'took part in', 'events-certificates' ), group: 'text' },
		hours_label: { label: __( 'Workload', 'events-certificates' ), group: 'text' },
		date_label: { label: __( 'DATE', 'events-certificates' ), group: 'text' },
		time_label: { label: __( 'TIME', 'events-certificates' ), group: 'text' },
		venue_label: { label: __( 'VENUE', 'events-certificates' ), group: 'text' },
		speakers_label: { label: __( 'SPEAKER', 'events-certificates' ) },
		title_text: { label: __( 'Certificate of participation', 'events-certificates' ), group: 'text' },
		title_plain: { label: __( 'Certificate', 'events-certificates' ), group: 'text' },
		intro_text: { label: __( 'This is to certify that', 'events-certificates' ), group: 'text' },
		issued_label: { label: __( 'Date of emission', 'events-certificates' ), group: 'text' },
		place_date_label: { label: __( 'Place and date', 'events-certificates' ), group: 'text' },
		verify_hint: { label: __( 'Use the code above to verify at:', 'events-certificates' ), group: 'text' },
	};
}

const MARKS = { b: 'strong, b', i: 'em, i' };

/** Is the chip bold/italic: inside a <strong>/<em> of the editable. */
function hasMark( chip: HTMLElement, root: HTMLElement | null, mark: 'b' | 'i' ): boolean {
	const anc = chip.parentElement?.closest( MARKS[ mark ] );
	return !! anc && !! root?.contains( anc );
}

/** Bold or italic on one chip: wraps it, or moves it out of the mark (splitting the mark around it). */
function toggleMark( chip: HTMLElement, root: HTMLElement | null, mark: 'b' | 'i' ) {
	const anc = chip.parentElement?.closest( MARKS[ mark ] ) as HTMLElement | null;
	if ( ! anc || ! root?.contains( anc ) ) {
		const wrap = document.createElement( mark === 'b' ? 'strong' : 'em' );
		chip.replaceWith( wrap );
		wrap.appendChild( chip );
		return;
	}
	const range = document.createRange();
	if ( anc.lastChild && chip !== anc.lastChild && ! chip.contains( anc.lastChild ) ) {
		range.setStartAfter( chip );
		range.setEndAfter( anc.lastChild );
		const tail = anc.cloneNode( false ) as HTMLElement;
		tail.append( range.extractContents() );
		anc.after( tail );
	}
	range.setStartBefore( chip );
	range.setEndAfter( anc.lastChild as Node );
	anc.after( range.extractContents() );
	if ( ! anc.textContent && ! anc.querySelector( '.evcert-chip' ) ) {
		anc.remove();
	}
}

// Text and attribute values alike: the quotes are escaped too, so a value can never close an attribute.
const esc = ( v: string ) => v.replace( /&/g, '&amp;' ).replace( /</g, '&lt;' ).replace( />/g, '&gt;' ).replace( /"/g, '&quot;' ).replace( /'/g, '&#39;' );

/**
 * A text that is only fields (the code, the date, the verification address,
 * a standard text…), with at most spaces or line breaks between them: it
 * edits like an empty paragraph, the fields' preview values as its
 * placeholder. Typing replaces it with your own text; emptying it brings the
 * fields back. Fields show as chips only among text of your own.
 */
export function tokenOnly( runs: Run[] ): Run[] | null {
	return runs.some( ( r ) => 'field' in r ) && runs.every( ( r ) => 'field' in r || ! r.text.trim() ) ? runs : null;
}

/** Whether the editable holds nothing (a lone <br> or spaces count as nothing). */
const isBlank = ( runs: Run[] ) => runs.every( ( r ) => 'text' in r && ! r.text.trim() );

/** Runs as the editable's HTML: text in spans, fields as non-editable chips. */
function toHtml( runs: Run[], info: Record< string, FieldInfo > ): string {
	return runs
		.map( ( run, index ) => {
			let html =
				'field' in run
					? `<span class="evcert-chip" contenteditable="false" data-field="${ esc( run.field ) }" data-format="${ esc( run.format || '' ) }" data-index="${ index }">${ esc( info[ run.field ]?.label || run.field ) }</span>`
					: esc( run.text ).replace( /\n/g, '<br>' );
			if ( run.i ) {
				html = `<em>${ html }</em>`;
			}
			if ( run.b ) {
				html = `<strong>${ html }</strong>`;
			}
			return html;
		} )
		.join( '' );
}

/** The editable's DOM back to runs (merging neighbours with the same marks). */
function fromDom( root: HTMLElement ): Run[] {
	const runs: Run[] = [];
	const push = ( run: Run ) => {
		const last = runs[ runs.length - 1 ];
		if ( last && 'text' in last && 'text' in run && !! last.b === !! run.b && !! last.i === !! run.i ) {
			last.text += run.text;
			return;
		}
		runs.push( run );
	};
	const walk = ( node: Node, b: boolean, i: boolean ) => {
		if ( node.nodeType === Node.TEXT_NODE ) {
			const text = ( node.textContent || '' ).replace( / /g, ' ' );
			if ( text ) {
				push( { text, ...( b ? { b } : {} ), ...( i ? { i } : {} ) } );
			}
			return;
		}
		if ( ! ( node instanceof HTMLElement ) ) {
			return;
		}
		if ( node.dataset.field ) {
			push( { field: node.dataset.field, ...( node.dataset.format ? { format: node.dataset.format } : {} ), ...( b ? { b } : {} ), ...( i ? { i } : {} ) } );
			return;
		}
		if ( node.tagName === 'BR' ) {
			if ( node.parentElement && BLOCKS.includes( node.parentElement.tagName ) && node.parentElement.childNodes.length === 1 ) {
				return;
			}
			push( { text: '\n', ...( b ? { b } : {} ), ...( i ? { i } : {} ) } );
			return;
		}
		// A block (what Enter makes, a pasted paragraph) after something starts a new line; its own <br> that holds the place of an empty line is not one more.
		if ( BLOCKS.includes( node.tagName ) && ( node.previousSibling || runs.length ) && ! ( runs[ runs.length - 1 ] as { text?: string } | undefined )?.text?.endsWith( '\n' ) ) {
			push( { text: '\n', ...( b ? { b } : {} ), ...( i ? { i } : {} ) } );
		}
		const weight = node.style.fontWeight;
		const nb = b || node.tagName === 'B' || node.tagName === 'STRONG' || weight === 'bold' || Number( weight ) >= 600;
		const ni = i || node.tagName === 'I' || node.tagName === 'EM' || node.style.fontStyle === 'italic';
		node.childNodes.forEach( ( child ) => walk( child, nb, ni ) );
	};
	root.childNodes.forEach( ( child ) => walk( child, false, false ) );
	return runs;
}

export type FieldTextCommands = { bold: () => void; italic: () => void; insertField: ( field: string ) => void };

type FieldTextProps = {
	label: string;
	runs: Run[];
	onChange: ( runs: Run[] ) => void;
	sample: Record< string, string >;
	locale: string;
	// Inline: just the editable (on the canvas), styled like the element; the toolbar lives elsewhere.
	inline?: boolean;
	style?: Record< string, string | number | undefined >;
	commands?: { current: FieldTextCommands | null };
	onDone?: () => void;
	// Bold/italic state of the selection or of the selected field, for the toolbar's toggles.
	onMarks?: ( marks: { b: boolean; i: boolean } ) => void;
	// Preview values editable from a field's popover (the Certificate tab's Preview data).
	preview?: { defaults: Record< string, string >; overrides: Record< string, string >; set: ( key: string, value: string ) => void };
	// What an empty box shows (the date of emission: the format of the site), and whether a [[field]] is only text (the words of a date format are not fields).
	emptyText?: string;
	plain?: boolean;
	// The blocks "/" offers, and what to do with the one chosen (with the words as they are without the "/"): only the canvas has them.
	blocks?: { items: InsertItem[]; choose: ( type: Insertable, runs: Run[] ) => void };
};

export default function FieldText( { label, runs, onChange, sample, locale, inline, style, commands, onDone, onMarks, preview, emptyText, plain, blocks }: FieldTextProps ) {
	const info = fields();
	const ref = useRef< HTMLDivElement >( null );
	const last = useRef< string >( '' );
	const [ chip, setChip ] = useState< { el: HTMLElement; index: number } | null >( null );
	// The fields this element stands for while it shows as a placeholder.
	const placeholder = tokenOnly( runs );
	const tokens = useRef< Run[] | null >( placeholder );
	if ( placeholder ) {
		tokens.current = placeholder;
	}
	// Nothing written, and a text to show in its place.
	const blankText = emptyText !== undefined && ! placeholder && isBlank( runs );
	const placeholderText = blankText ? emptyText : tokens.current ? tokens.current.map( ( r ) => ( 'field' in r ? fieldValue( r.field, r.format, sample, locale ) : r.text ) ).join( '' ) : '';
	const firstField = placeholder?.find( ( r ) => 'field' in r );

	// Only rewrite the DOM when the value changed from outside (undo, another element).
	useLayoutEffect( () => {
		const html = placeholder ? '' : toHtml( runs, info );
		if ( ref.current && html !== last.current && ( placeholder ? ! isBlank( fromDom( ref.current ) ) : toHtml( fromDom( ref.current ), info ) !== html ) ) {
			ref.current.innerHTML = html;
		}
		last.current = html;
	}, [ runs ] );

	// An empty editable holds a lone <br>: it is the line the caret is on, so the caret is where the first line of the text will be (the placeholder is drawn over that same place by the style
	// sheet; without a line the caret would sit at the top of a text that is centered or at the bottom of its box).
	useLayoutEffect( () => {
		const root = ref.current;
		if ( root && ( blankText || placeholder ) && ! root.firstChild ) {
			root.innerHTML = '<br>';
			if ( document.activeElement === root ) {
				window.getSelection()?.collapse( root, 0 );
			}
		}
	} );
	const emit = () => {
		if ( ref.current ) {
			const next = fromDom( ref.current );
			if ( isBlank( next ) && tokens.current ) {
				last.current = '';
				onChange( tokens.current );
				return;
			}
			last.current = toHtml( next, info );
			onChange( next );
		}
	};
	/** The runs of what is selected in the editable (inside bold or italic, the selection has the mark too). */
	const selectedRuns = (): Run[] | null => {
		const root = ref.current;
		const selection = window.getSelection();
		if ( ! root || ! selection || selection.isCollapsed || ! selection.rangeCount || ! root.contains( selection.anchorNode ) ) {
			return null;
		}
		const range = selection.getRangeAt( 0 );
		let holder: HTMLElement = document.createElement( 'div' );
		holder.appendChild( range.cloneContents() );
		for ( let node: Node | null = range.commonAncestorContainer; node && node !== root; node = node.parentNode ) {
			if ( node instanceof HTMLElement && /^(STRONG|B|EM|I)$/.test( node.tagName ) ) {
				const wrap = document.createElement( node.tagName );
				wrap.appendChild( holder );
				const outer = document.createElement( 'div' );
				outer.appendChild( wrap );
				holder = outer;
			}
		}
		return fromDom( holder );
	};
	const onCopy = ( event: React.ClipboardEvent, cut = false ) => {
		const runs = selectedRuns();
		if ( ! runs ) {
			return;
		}
		event.preventDefault();
		event.clipboardData.setData( 'text/plain', textFromRuns( runs ) );
		if ( cut ) {
			document.execCommand( 'delete' );
		}
	};
	const onPaste = ( event: React.ClipboardEvent ) => {
		event.preventDefault();
		const keys = plain ? [] : Object.keys( info );
		const html = event.clipboardData.getData( 'text/html' );
		let runs: Run[];
		if ( html ) {
			// From another page: its marks and line breaks, and a [field] in its text.
			const body = new DOMParser().parseFromString( html, 'text/html' ).body;
			runs = fieldsInRuns( fromDom( body ), keys );
		} else {
			runs = runsFromText( event.clipboardData.getData( 'text/plain' ), keys );
		}
		if ( runs.length ) {
			document.execCommand( 'insertHTML', false, toHtml( runs, info ) );
		}
	};
	const editableClass = ( base: string ) => [ base, ( placeholder || blankText ) && 'is-placeholder', firstField?.b && 'is-placeholder-b', firstField?.i && 'is-placeholder-i' ].filter( Boolean ).join( ' ' );

	const insertField = ( field: string ) => {
		const root = ref.current;
		if ( ! root ) {
			return;
		}
		root.focus();
		const selection = window.getSelection();
		let range = selection && selection.rangeCount ? selection.getRangeAt( 0 ) : null;
		if ( ! range || ! root.contains( range.commonAncestorContainer ) ) {
			range = document.createRange();
			range.selectNodeContents( root );
			range.collapse( false );
		}
		const span = document.createElement( 'span' );
		span.className = 'evcert-chip';
		span.contentEditable = 'false';
		span.dataset.field = field;
		span.textContent = info[ field ]?.label || field;
		range.deleteContents();
		range.insertNode( span );
		const space = document.createTextNode( ' ' );
		span.after( space );
		range.setStartAfter( space );
		range.collapse( true );
		selection?.removeAllRanges();
		selection?.addRange( range );
		emit();
	};

	// "/" opens the list of blocks (the post editor's does: a block takes the place of an empty text, else it goes after the text) and "[[" the list of fields (docs/decisions/0081). What is
	// typed after the key filters the list, the arrows choose, Enter or Tab take the choice (the key and what was typed leave the text), Escape closes the list and leaves them.
	const [ menu, setMenu ] = useState< { kind: 'blocks' | 'fields'; keys: string[]; index: number; rect: DOMRect } | null >( null );
	// The key that Escape closed: the list does not open again for it (typing `[[name` and then `]]` by hand must not bring it back).
	const dismissed = useRef< { node: Node; start: number } | null >( null );
	/** The key before the caret that opens a list, in the text node the caret is in: where it starts, what was typed after it, and which list it opens. */
	const trigger = (): { kind: 'blocks' | 'fields'; start: number; query: string; node: Node; offset: number } | null => {
		const root = ref.current;
		const selection = window.getSelection();
		if ( plain || ! root || ! selection || ! selection.isCollapsed || ! selection.anchorNode || ! root.contains( selection.anchorNode ) || selection.anchorNode.nodeType !== Node.TEXT_NODE ) {
			return null;
		}
		const node = selection.anchorNode;
		const offset = selection.anchorOffset;
		const before = ( node.textContent || '' ).slice( 0, offset );
		const field = fieldsAt( before );
		if ( field ) {
			return { kind: 'fields', ...field, node, offset };
		}
		const block = blocks ? slashAt( before ) : null;
		return block ? { kind: 'blocks', ...block, node, offset } : null;
	};
	const updateMenu = ( index = 0 ) => {
		const at = trigger();
		if ( ! at ) {
			dismissed.current = null;
			setMenu( null );
			return;
		}
		if ( dismissed.current && dismissed.current.node === at.node && dismissed.current.start === at.start ) {
			setMenu( null );
			return;
		}
		const keys = at.kind === 'fields' ? matchFields( Object.entries( info ), at.query ) : shownBlocks( blocks?.items || [], at.query ).map( ( item ) => item.type as string );
		if ( ! keys.length ) {
			setMenu( null );
			return;
		}
		const range = window.getSelection()?.getRangeAt( 0 ).cloneRange();
		setMenu( { kind: at.kind, keys, index: Math.min( index, keys.length - 1 ), rect: range ? range.getBoundingClientRect() : new DOMRect() } );
	};
	/** Takes what was chosen: a field replaces the "[[" and what was typed; a block is told to the editor (with the words, without the "/"), which puts it in the place of the text or after it. */
	const chooseMenu = ( key: string ) => {
		const at = trigger();
		setMenu( null );
		if ( ! at ) {
			return;
		}
		const selection = window.getSelection();
		if ( at.kind === 'fields' && selection ) {
			const range = document.createRange();
			range.setStart( at.node, at.start );
			range.setEnd( at.node, at.offset );
			range.deleteContents();
			selection.removeAllRanges();
			selection.addRange( range );
			insertField( key );
		} else if ( at.kind === 'blocks' && blocks && ref.current ) {
			at.node.textContent = withoutTrigger( at.node.textContent || '', at.start, at.offset );
			blocks.choose( key as Insertable, fromDom( ref.current ) );
		}
	};
	/** The keys the open list takes (true when it took it). */
	const menuKey = ( event: React.KeyboardEvent ): boolean => {
		if ( ! menu ) {
			return false;
		}
		if ( event.key === 'ArrowDown' || event.key === 'ArrowUp' ) {
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			setMenu( { ...menu, index: ( menu.index + step + menu.keys.length ) % menu.keys.length } );
			return true;
		}
		if ( event.key === 'Enter' || event.key === 'Tab' ) {
			event.preventDefault();
			chooseMenu( menu.keys[ menu.index ] );
			return true;
		}
		if ( event.key === 'Escape' ) {
			event.preventDefault();
			const at = trigger();
			dismissed.current = at ? { node: at.node, start: at.start } : null;
			setMenu( null );
			return true;
		}
		return false;
	};
	// The list is named on the editable (aria-owns, aria-activedescendant) and its size is said, as the core's autocomplete does.
	const listId = useId();
	const menuPopover = menu && (
		<SlashList
			rect={ menu.rect }
			listId={ listId }
			kind={ menu.kind }
			index={ menu.index }
			options={ menu.keys.map( ( key ) => {
				const item = menu.kind === 'blocks' ? blocks?.items.find( ( candidate ) => candidate.type === key ) : undefined;
				return { key, label: item ? item.title : info[ key ]?.label || key, icon: item ? elementIcon( item.type ) : undefined };
			} ) }
			onChoose={ chooseMenu }
			onHover={ ( index ) => setMenu( { ...menu, index } ) }
		/>
	);
	useEffect( () => {
		if ( ! menu ) {
			return;
		}
		const timer = window.setTimeout( () => speak( resultsMessage( menu.keys.length ), 'assertive' ), 500 );
		return () => window.clearTimeout( timer );
	}, [ menu?.kind, menu?.keys.join( ',' ) ] );
	const listAria = menu ? { 'aria-autocomplete': 'list' as const, 'aria-owns': listId, 'aria-activedescendant': optionId( listId, menu.keys[ menu.index ] ) } : {};

	// The selected field (clicked chip): Bold/Italic toggle its marks instead of the text selection's.
	const chipRef = useRef< HTMLElement | null >( null );
	const selectChip = ( el: HTMLElement | null ) => {
		chipRef.current?.classList.remove( 'is-selected' );
		chipRef.current = el;
		el?.classList.add( 'is-selected' );
	};
	const reportMarks = () => {
		if ( ! onMarks ) {
			return;
		}
		const root = ref.current;
		if ( chipRef.current && root?.contains( chipRef.current ) ) {
			onMarks( { b: hasMark( chipRef.current, root, 'b' ), i: hasMark( chipRef.current, root, 'i' ) } );
			return;
		}
		const selection = window.getSelection();
		if ( root && selection?.anchorNode && root.contains( selection.anchorNode ) ) {
			onMarks( { b: document.queryCommandState( 'bold' ), i: document.queryCommandState( 'italic' ) } );
		}
	};
	const mark = ( which: 'b' | 'i' ) => {
		if ( chipRef.current && ref.current?.contains( chipRef.current ) ) {
			toggleMark( chipRef.current, ref.current, which );
		} else {
			document.execCommand( which === 'b' ? 'bold' : 'italic' );
		}
		emit();
		reportMarks();
	};

	if ( commands ) {
		commands.current = {
			bold: () => mark( 'b' ),
			italic: () => mark( 'i' ),
			insertField,
		};
	}

	// Keep the toolbar's toggles in step with the caret.
	useEffect( () => {
		const onSelection = () => reportMarks();
		document.addEventListener( 'selectionchange', onSelection );
		return () => document.removeEventListener( 'selectionchange', onSelection );
	}, [] );

	// On the canvas: focus with the caret at the end as soon as editing starts.
	useEffect( () => {
		if ( ! inline || ! ref.current ) {
			return;
		}
		ref.current.focus();
		const range = document.createRange();
		range.selectNodeContents( ref.current );
		range.collapse( false );
		const selection = window.getSelection();
		selection?.removeAllRanges();
		selection?.addRange( range );
	}, [] );

	useEffect( () => {
		const root = ref.current;
		if ( ! root ) {
			return;
		}
		const onClick = ( event: MouseEvent ) => {
			const target = ( event.target as HTMLElement ).closest( '.evcert-chip' ) as HTMLElement | null;
			selectChip( target );
			if ( target ) {
				setChip( { el: target, index: Number( target.dataset.index ?? -1 ) } );
			}
			reportMarks();
		};
		root.addEventListener( 'click', onClick );
		return () => root.removeEventListener( 'click', onClick );
	}, [] );

	const chipField = chip?.el.dataset.field || '';
	const chipInfo = info[ chipField ];

	const chipPopover = chip && chipInfo && (
					<Popover anchor={ chip.el } onClose={ () => setChip( null ) } placement="bottom-start" focusOnMount={ false }>
						<div className="evcert-chip-popover">
							<strong>{ chipInfo.label }</strong>
							{ preview && PREVIEW_KEYS.includes( chipField ) ? (
								<TextControl
									__next40pxDefaultSize
									__nextHasNoMarginBottom
									label={ __( 'Preview value', 'events-certificates' ) }
									value={ preview.overrides[ chipField ] || '' }
									placeholder={ preview.defaults[ chipField ] }
									onChange={ ( v ) => preview.set( chipField, v ) }
								/>
							) : (
								<p className="evcert-chip-sample">{ fieldValue( chipField, chip.el.dataset.format, sample, locale ) }</p>
							) }
							{ chipInfo.formats && (
								<SelectControl
									__next40pxDefaultSize
									label={ __( 'Format', 'events-certificates' ) }
									value={ chip.el.dataset.format || chipInfo.formats[ 0 ].key }
									options={ chipInfo.formats.map( ( f ) => ( { label: `${ f.label } — ${ fieldValue( chipField, f.key, sample, locale ) }`, value: f.key } ) ) }
									onChange={ ( format ) => {
										chip.el.dataset.format = format;
										emit();
										setChip( { ...chip } );
									} }
								/>
							) }
							<Button
								variant="link"
								isDestructive
								onClick={ () => {
									chip.el.remove();
									setChip( null );
									emit();
								} }
							>
								{ __( 'Remove field', 'events-certificates' ) }
							</Button>
						</div>
					</Popover>
	);

	if ( inline ) {
		return (
			<>
			<div
					ref={ ref }
					className={ editableClass( inline ? 'evcert-text evcert-text--editing' : 'evcert-field-text-input' ) }
					data-placeholder={ placeholderText || undefined }
					style={ inline ? style : undefined }
					contentEditable
					suppressContentEditableWarning
					role="textbox"
					{ ...listAria }
					aria-multiline="true"
					aria-label={ label }
					onInput={ () => { emit(); updateMenu(); } }
					onBlur={ ( event ) => {
						setMenu( null );
						// Leaving the text (not into its chip popover or the toolbar) ends inline editing.
						const next = event.relatedTarget as HTMLElement | null;
						if ( inline && onDone && ! next?.closest( '.components-popover, .evcert-element-toolbar' ) ) {
							onDone();
						}
					} }
					onKeyDown={ ( event ) => {
						if ( menuKey( event ) ) {
							event.stopPropagation();
							return;
						}
						if ( inline && event.key === 'Escape' ) {
							event.preventDefault();
							onDone?.();
							return;
						}
						if ( ( event.metaKey || event.ctrlKey ) && ( event.key === 'b' || event.key === 'i' ) ) {
							event.preventDefault();
							mark( event.key );
						} else if ( ! event.metaKey && ! event.ctrlKey && chipRef.current ) {
							selectChip( null );
						}
						event.stopPropagation();
					} }
					onCopy={ onCopy }
					onCut={ ( event ) => onCopy( event, true ) }
					onPaste={ onPaste }
				/>
			{ chipPopover }
			{ menuPopover }
			</>
		);
	}

	return (
		<div className="evcert-field-text">
			<div className="evcert-field-text-label">{ label }</div>
			<div className="evcert-field-text-toolbar">
				<Button size="small" onMouseDown={ ( e: { preventDefault: () => void } ) => e.preventDefault() } onClick={ () => { document.execCommand( 'bold' ); emit(); } } label={ __( 'Bold', 'events-certificates' ) } shortcut="⌘B">
					<strong>B</strong>
				</Button>
				<Button size="small" onMouseDown={ ( e: { preventDefault: () => void } ) => e.preventDefault() } onClick={ () => { document.execCommand( 'italic' ); emit(); } } label={ __( 'Italic', 'events-certificates' ) } shortcut="⌘I">
					<em>I</em>
				</Button>
				<Dropdown
					popoverProps={ { placement: 'bottom-start' } }
					renderToggle={ ( { isOpen, onToggle } ) => (
						<Button size="small" variant="secondary" onMouseDown={ ( e: { preventDefault: () => void } ) => e.preventDefault() } onClick={ onToggle } aria-expanded={ isOpen }>
							{ __( '+ Field', 'events-certificates' ) }
						</Button>
					) }
					renderContent={ ( { onClose } ) => (
						<>
							{ [ false, true ].map( ( isText ) => (
								<MenuGroup key={ String( isText ) } label={ isText ? __( 'Translated texts', 'events-certificates' ) : __( 'Insert a field', 'events-certificates' ) }>
									{ Object.entries( info )
										.filter( ( [ , f ] ) => ( f.group === 'text' ) === isText )
										.map( ( [ key, f ] ) => (
											<MenuItem
												key={ key }
												info={ isText ? undefined : fieldValue( key, undefined, sample, locale ) }
												onClick={ () => {
													insertField( key );
													onClose();
												} }
											>
												{ f.label }
											</MenuItem>
										) ) }
								</MenuGroup>
							) ) }
						</>
					) }
				/>
			</div>
			<div
				ref={ ref }
				className={ editableClass( inline ? 'evcert-text evcert-text--editing' : 'evcert-field-text-input' ) }
					data-placeholder={ placeholderText || undefined }
				style={ inline ? style : undefined }
				contentEditable
				suppressContentEditableWarning
				role="textbox"
					{ ...listAria }
				aria-multiline="true"
				aria-label={ label }
				onInput={ () => { emit(); updateMenu(); } }
				onBlur={ ( event ) => {
					setMenu( null );
					// Leaving the text (not into its chip popover or the toolbar) ends inline editing.
					const next = event.relatedTarget as HTMLElement | null;
					if ( inline && onDone && ! next?.closest( '.components-popover, .evcert-element-toolbar' ) ) {
						onDone();
					}
				} }
				onKeyDown={ ( event ) => {
					if ( menuKey( event ) ) {
						event.stopPropagation();
						return;
					}
					if ( inline && event.key === 'Escape' ) {
						event.preventDefault();
						onDone?.();
						return;
					}
					if ( ( event.metaKey || event.ctrlKey ) && ( event.key === 'b' || event.key === 'i' ) ) {
						event.preventDefault();
						mark( event.key );
					} else if ( ! event.metaKey && ! event.ctrlKey && chipRef.current ) {
						selectChip( null );
					}
					event.stopPropagation();
				} }
				onCopy={ onCopy }
				onCut={ ( event ) => onCopy( event, true ) }
				onPaste={ onPaste }
			/>
			{ chipPopover }
			{ menuPopover }
		</div>
	);
}
