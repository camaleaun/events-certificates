/**
 * The Templates list: drag the rows to put the templates in order (as WooCommerce's products are: the row, the one before and the one
 * after go to the server), and Quick Edit of a template's name and roles in its row.
 */
jQuery( function ( $ ) {
	var data = window.evcertTemplatesList;
	var $body = $( 'table.widefat tbody' );

	if ( data.sortable && $body.find( 'tr' ).length > 1 ) {
		$body.find( 'th, td' ).css( 'cursor', 'move' );
		$body.sortable( {
			items: 'tr:not(.inline-edit-row)',
			cursor: 'move',
			axis: 'y',
			containment: 'table.widefat',
			scrollSensitivity: 40,
			helper: function ( event, ui ) {
				ui.children().each( function () {
					$( this ).width( $( this ).width() );
				} );
				return ui;
			},
			start: function ( event, ui ) {
				ui.item.css( 'background-color', '#ffffff' ).css( 'outline', '1px solid #dfdfdf' );
			},
			stop: function ( event, ui ) {
				ui.item.removeAttr( 'style' );
			},
			update: function ( event, ui ) {
				$body.sortable( 'disable' );
				$.post(
					data.ajaxUrl,
					{
						action: 'evcert_template_ordering',
						security: data.nonce,
						id: ui.item.data( 'id' ),
						previd: ui.item.prev().data( 'id' ) || 0,
						nextid: ui.item.next().data( 'id' ) || 0,
					},
					function () {
						$body.sortable( 'enable' );
					}
				);
				$body.find( 'tr' ).each( function ( i ) {
					$( this ).toggleClass( 'alternate', i % 2 === 0 );
				} );
			},
		} );
	}

	function close( $edit ) {
		$edit.prev( 'tr' ).show().find( '.editinline' ).attr( 'aria-expanded', 'false' ).trigger( 'focus' );
		$edit.remove();
	}

	$body.on( 'click', '.editinline', function () {
		var $row = $( this ).closest( 'tr' );
		var id = $row.data( 'id' );
		var $hidden = $( '#inline_' + id );
		var roles = ( $hidden.find( '.template_roles' ).text() || '' ).split( ',' );
		var isDefault = '1' === $hidden.find( '.template_is_default' ).text();
		var columns = $row.children().length;
		var boxes = '';
		if ( ! isDefault ) {
			$.each( data.roles, function ( slug ) {
				boxes += '<li><label class="selectit"><input type="checkbox" name="roles[]" value="' + slug + '"' + ( roles.indexOf( slug ) > -1 ? ' checked' : '' ) + '> <span class="checkbox-title"></span></label></li>';
			} );
		}
		// The markup of core's quick edit of a term and of a post's categories, so it looks and works as they do.
		var $edit = $(
			'<tr class="inline-edit-row quick-edit-row"><td colspan="' + columns + '" class="colspanchange"><div class="inline-edit-wrapper" role="region">' +
				'<fieldset><legend class="inline-edit-legend"></legend><div class="inline-edit-col">' +
				'<label><span class="title"></span><span class="input-text-wrap"><input type="text" name="title" class="ptitle"></span></label>' +
				'<label><span class="title"></span><span class="input-text-wrap"><input type="text" name="slug" class="ptitle"></span></label>' +
				'</div></fieldset>' +
				( isDefault ? '' : '<fieldset class="inline-edit-categories"><div class="inline-edit-col"><span class="title inline-edit-categories-label"></span><ul class="cat-checklist">' + boxes + '</ul></div></fieldset>' ) +
				'<div class="inline-edit-save submit"><button type="button" class="save button button-primary"></button> <button type="button" class="cancel button"></button><span class="spinner"></span>' +
				'<div class="notice notice-error notice-alt inline hidden"><p class="error"></p></div></div>' +
				'</div></td></tr>'
		);
		$edit.find( '.inline-edit-legend' ).text( data.i18n.quickEdit );
		$edit.find( '.title' ).eq( 0 ).text( data.i18n.name );
		$edit.find( '.title' ).eq( 1 ).text( data.i18n.slug );
		$edit.find( '.inline-edit-categories-label' ).text( data.i18n.appliesTo );
		$edit.find( 'input[name="title"]' ).val( $hidden.find( '.template_title' ).text() );
		$edit.find( 'input[name="slug"]' ).val( $hidden.find( '.template_slug' ).text() );
		$edit.find( '.checkbox-title' ).each( function ( i ) {
			$( this ).text( Object.values( data.roles )[ i ] );
		} );
		$edit.find( '.cancel' ).text( data.i18n.cancel );
		$edit.find( '.save' ).text( data.i18n.update );
		$( this ).attr( 'aria-expanded', 'true' );
		$row.hide().after( $edit );
		$edit.find( 'input[name="title"]' ).trigger( 'focus' );

		$edit.on( 'click', '.cancel', function () {
			close( $edit );
		} );
		$edit.on( 'keydown', function ( event ) {
			if ( 27 === event.which ) {
				close( $edit );
			} else if ( 13 === event.which && 'INPUT' === event.target.tagName && 'text' === event.target.type ) {
				event.preventDefault();
				$edit.find( '.save' ).trigger( 'click' );
			}
		} );
		$edit.on( 'click', '.save', function () {
			var $spinner = $edit.find( '.spinner' ).addClass( 'is-active' );
			$edit.find( '.notice' ).addClass( 'hidden' );
			$.post(
				data.ajaxUrl,
				{
					action: 'evcert_template_quick_edit',
					security: data.nonce,
					id: id,
					title: $edit.find( 'input[name="title"]' ).val(),
					slug: $edit.find( 'input[name="slug"]' ).val(),
					roles: $edit.find( 'input[name="roles[]"]:checked' ).map( function () {
						return this.value;
					} ).get(),
				}
			)
				.done( function ( response ) {
					if ( response && response.success ) {
						$edit.prev( 'tr' ).remove();
						$edit.replaceWith( response.data.row );
						$( '#template-' + id + ' .editinline' ).trigger( 'focus' );
					} else {
						$spinner.removeClass( 'is-active' );
						$edit.find( '.error' ).text( data.i18n.error ).closest( '.notice' ).removeClass( 'hidden' );
					}
				} )
				.fail( function () {
					$spinner.removeClass( 'is-active' );
					$edit.find( '.error' ).text( data.i18n.error ).closest( '.notice' ).removeClass( 'hidden' );
				} );
		} );
	} );
} );
