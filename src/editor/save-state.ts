/**
 * What the header says about saving, as the post editor's saved state does: "Saving…" while it saves, "Saved" when nothing changed (and for a moment after a save, even if the design
 * changed in that moment: `forced`), "Unsaved changes" when something did. Nothing while it loads, and nothing on an error (the Save button tells that).
 */
export type EditorStatus = 'loading' | 'saved' | 'dirty' | 'saving' | 'error';

export function savedState( status: EditorStatus, forced: boolean ): 'saving' | 'saved' | 'unsaved' | null {
	if ( status === 'saving' ) {
		return 'saving';
	}
	if ( status === 'saved' || ( status === 'dirty' && forced ) ) {
		return 'saved';
	}
	return status === 'dirty' ? 'unsaved' : null;
}
