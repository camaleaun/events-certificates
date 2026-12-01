/**
 * What the editor offers that the site can switch (window.evcertEditor, made by includes/admin-app.php).
 */
type Config = { evcertEditor?: { grid?: boolean } };

/**
 * Whether Grid is offered as a layout (the variation picker, the Options menu, the List's variations). It is out of the screens by default and kept in the code: the option
 * `evcert_editor_grid` or the filter of the same name (PHP) turns it on. A group that already is a grid keeps showing and working either way.
 */
export const gridEnabled = (): boolean => typeof window !== 'undefined' && !! ( window as unknown as Config ).evcertEditor?.grid;
