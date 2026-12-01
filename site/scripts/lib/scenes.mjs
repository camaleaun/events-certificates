// The steps that put a screen in the state a screenshot shows (manifest `scene`). Each gets the Playwright page, after it loaded.
export const scenes = {
	// A list with the pointer on its first row, so the row actions (Certificates...) show.
	'hover-first-row': async ( page ) => {
		await page.locator( '#the-list tr' ).first().hover();
		await page.waitForTimeout( 500 );
	},
	// The public page with its Meetup tutorial folded: the form and the preview are what the picture is about.
	'hide-tutorial': async ( page ) => {
		await page.locator( '#evcert-tutorial > summary' ).click();
		// No focus ring on the summary: the picture shows the page, not where the pointer was.
		await page.evaluate( () => document.activeElement?.blur() );
		await page.waitForTimeout( 400 );
	},
	// The editor with the inserter open on the left and the settings on the right, Colors and Preview data open.
	'editor-panels': async ( page, t ) => {
		// The preview data of the design (Certificate tab): a workload of 2 hours, as the sample event has, not the 8 of the default.
		await page.getByRole( 'button', { name: t( 'Settings' ), exact: true } ).click();
		// The rows are buttons that show the value: the workload is the one that says 8.
		await page.getByRole( 'button', { name: /^[28]$/ } ).click();
		await page.getByLabel( t( 'Workload (hours)' ) ).fill( '2' );
		await page.keyboard.press( 'Escape' );
		await page.getByRole( 'button', { name: t( 'Settings' ), exact: true } ).click();
		// Saved on the demo site, so the panel says Saved and not Unsaved changes (the next run finds the 2 already there).
		const save = page.getByRole( 'button', { name: t( 'Save' ), exact: true } );
		if ( await save.isEnabled() ) {
			await save.click();
			await page.waitForTimeout( 2500 );
		}
		await page.getByRole( 'button', { name: t( 'Add block' ) } ).click();
		const settings = page.getByRole( 'button', { name: t( 'Settings' ), exact: true } );
		if ( ( await settings.getAttribute( 'aria-pressed' ) ) !== 'true' ) {
			await settings.click();
		}
		// Colors and Preview data are always open (a heading, no toggle).
		// A click on a part of the top bar that does nothing (the empty end of its left side, before the title, which opens the commands) takes the focus ring off the panel header: the picture shows the screen, not where the pointer was.
		const left = await page.locator( '.evcert-header-left' ).boundingBox();
		if ( left ) {
			await page.mouse.click( left.x + left.width - 20, left.y + left.height / 2 );
		}
		await page.evaluate( () => document.activeElement?.blur() ).catch( () => {} );
		await page.waitForTimeout( 700 );
	},
	// The drawing of the Basic template (its Background, an SVG block) selected: its Position, Dimensions and View box, and the blocks inside it (its paths) in Content, with the data of the first path open.
	// Nothing is inserted or saved: the demo site keeps its template.
	'editor-inner-blocks': async ( page, t ) => {
		await page.getByRole( 'button', { name: t( 'List' ), exact: true } ).click();
		await page.getByRole( 'link', { name: /^(Background|Plano de fundo|Fundo)/ } ).first().click();
		// The sidebar is open with a block selected.
		await page.waitForTimeout( 700 );
		// Scrolled to the Content group, and its first path's data opened beside the sidebar.
		const first = page.locator( '.evcert-content-panel:not(.evcert-viewbox-panel)' ).first();
		await first.scrollIntoViewIfNeeded();
		await first.locator( 'button', { hasText: /^M/ } ).first().click();
		await page.waitForTimeout( 700 );
	},
	// The drawing of the Basic template (its Background) with the Content menu on "Paste another SVG": the box is empty with the drawing's own code as its placeholder, ready for a pasted SVG. Nothing is saved.
	'editor-svg-code': async ( page, t ) => {
		await page.getByRole( 'button', { name: t( 'List' ), exact: true } ).click();
		await page.getByRole( 'link', { name: /^(Background|Plano de fundo|Fundo)/ } ).first().click();
		await page.waitForTimeout( 500 );
		await page.getByRole( 'button', { name: t( 'Content options' ) } ).click();
		await page.getByRole( 'menuitem', { name: t( 'Paste another SVG' ) } ).click();
		await page.locator( '.evcert-content-panel__code textarea' ).scrollIntoViewIfNeeded();
		await page.waitForTimeout( 700 );
	},
	// A text that mixes words and a value (a tag): "took part in" and the event's title, in edit mode with the List and the options beside it.
	'editor-text-tags': async ( page, t ) => {
		await page.getByRole( 'button', { name: t( 'List' ), exact: true } ).click();
		await page.getByRole( 'link', { name: /^(Took part|Participou)/ } ).first().click();
		await page.waitForTimeout( 600 );
		await page.getByRole( 'button', { name: t( 'Edit text' ) } ).click();
		await page.waitForTimeout( 900 );
	},
	// The editor with the whole certificate selected, as the bar over several elements shows it.
	'editor-select-all': async ( page, t ) => {
		await page.locator( '.evcert-stage' ).first().click( { position: { x: 5, y: 5 } } ).catch( () => {} );
		await page.keyboard.press( 'Meta+a' );
		await page.waitForTimeout( 600 );
	},
};
