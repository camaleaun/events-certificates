/**
 * The keyboard shortcuts of the editor's header, the post editor's (packages/editor: displayShortcut, the undo/redo/save/list view/sidebar shortcuts of
 * global-keyboard-shortcuts/register-shortcuts.jsx). Pure, so they are tested without a browser: what the tooltips show and what a key press means.
 */
export type HeaderAction = 'undo' | 'redo' | 'save' | 'toggle-list' | 'toggle-settings';

export const isMac = ( platform: string ): boolean => /Mac|iP(hone|ad)/.test( platform );

/** The shortcuts as a tooltip writes them (the core's `displayShortcut`): letters in capitals, ⌘ ⇧ ⌃ ⌥ on a Mac and words elsewhere. */
export const display = ( mac: boolean ) => {
	const upper = ( key: string ) => key.toUpperCase();
	return {
		/** Cmd (Mac) or Ctrl. */
		primary: ( key: string ) => ( mac ? `⌘${ upper( key ) }` : `Ctrl+${ upper( key ) }` ),
		/** Shift + Cmd (Mac) or Ctrl + Shift. */
		primaryShift: ( key: string ) => ( mac ? `⇧⌘${ upper( key ) }` : `Ctrl+Shift+${ upper( key ) }` ),
		/** Option + Cmd (Mac) or Ctrl + Alt: the core's "primaryAlt" modifier. */
		primaryAlt: ( key: string ) => ( mac ? `⌥⌘${ upper( key ) }` : `Ctrl+Alt+${ upper( key ) }` ),
		/** Ctrl + Option (Mac) or Shift + Alt: the core's "access" modifier. */
		access: ( key: string ) => ( mac ? `⌃⌥${ upper( key ) }` : `Shift+Alt+${ upper( key ) }` ),
	};
};

/** Redo: Shift + Cmd + Z on a Mac, Ctrl + Y elsewhere (the core's editor-history/redo). */
export const redoShortcut = ( mac: boolean ): string => ( mac ? display( true ).primaryShift( 'z' ) : display( false ).primary( 'y' ) );

type Key = { key: string; code: string; metaKey: boolean; ctrlKey: boolean; shiftKey: boolean; altKey: boolean };

/** What a key press means for the header, or null. The List shortcut goes by the key's code: Option+O types "ø" on a Mac. */
export const headerKey = ( event: Key, mac: boolean ): HeaderAction | null => {
	const mod = event.metaKey || event.ctrlKey;
	const letter = event.key.toLowerCase();
	if ( mod && event.shiftKey && ! event.altKey && event.code === 'Comma' ) {
		return 'toggle-settings';
	}
	// Ctrl + Alt is AltGr on Windows (it types letters on some layouts), so the List shortcut never takes it there.
	if ( event.code === 'KeyO' && event.altKey && ( mac ? event.ctrlKey && ! event.metaKey && ! event.shiftKey : event.shiftKey && ! event.ctrlKey && ! event.metaKey ) ) {
		return 'toggle-list';
	}
	if ( mod && ! event.altKey && letter === 'z' ) {
		return event.shiftKey ? 'redo' : 'undo';
	}
	// Ctrl + Y is redo outside a Mac (on a Mac Cmd + Y is the browser's History).
	if ( ! mac && event.ctrlKey && ! event.metaKey && ! event.altKey && ! event.shiftKey && letter === 'y' ) {
		return 'redo';
	}
	if ( mod && ! event.altKey && letter === 's' ) {
		return 'save';
	}
	return null;
};

export type BlockAction = 'duplicate' | 'remove' | 'insert-before' | 'insert-after' | 'toggle-visibility' | 'rename' | 'group' | 'ungroup';

/**
 * What a key press means for the selected blocks, as the post editor has it (block-editor keyboard-shortcuts): Duplicate Shift+Cmd+D, Hide/Show Shift+Cmd+H, Add before and after
 * Option+Cmd+T / Y, Rename Option+Cmd+R, Delete Ctrl+Option+Z (Shift+Alt+Z outside a Mac), and the editor's own Group Cmd+G and Ungroup Shift+Cmd+G. The ones with Option go by the
 * key's code: Option types other characters on a Mac. Strict about the platform's modifier, so Ctrl + Option + Z on a Mac is Delete and not Cmd + something.
 */
export const blockKey = ( event: Key, mac: boolean ): BlockAction | null => {
	const primary = mac ? event.metaKey && ! event.ctrlKey : event.ctrlKey && ! event.metaKey;
	const letter = event.key.toLowerCase();
	if ( primary && ! event.altKey ) {
		if ( event.shiftKey && letter === 'd' ) {
			return 'duplicate';
		}
		if ( event.shiftKey && letter === 'h' ) {
			return 'toggle-visibility';
		}
		if ( letter === 'g' ) {
			return event.shiftKey ? 'ungroup' : 'group';
		}
		return null;
	}
	if ( primary && event.altKey && ! event.shiftKey ) {
		return { KeyT: 'insert-before', KeyY: 'insert-after', KeyR: 'rename' }[ event.code ] as BlockAction | undefined ?? null;
	}
	// The core's "access" combination: Ctrl + Option on a Mac, Shift + Alt elsewhere.
	const access = mac ? event.ctrlKey && event.altKey && ! event.metaKey && ! event.shiftKey : event.shiftKey && event.altKey && ! event.ctrlKey && ! event.metaKey;
	if ( access && event.code === 'KeyZ' ) {
		return 'remove';
	}
	return null;
};
