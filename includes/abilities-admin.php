<?php
/**
 * Abilities for what the screens manage beyond the everyday flow (docs/decisions/0064): an event in the Trash, a participant's data, a certificate's Trash and corrections, and the tools of Settings.
 * Same helpers as the others (meta(), can_manage(), register_for_mode(), rest_error()).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Abilities;

use EventsCertificate\Bundle;
use EventsCertificate\Certificates;
use EventsCertificate\Events;
use EventsCertificate\People;
use EventsCertificate\Restrictions;
use EventsCertificate\Tools;
use WP_Error;

defined( 'ABSPATH' ) || exit;

/**
 * The event an ability names, in the Trash or not.
 *
 * @param array<string, mixed> $input Input (event_id).
 * @return array<string, mixed>|WP_Error
 */
function event_in_any_state( array $input ) {
	if ( empty( $input['event_id'] ) ) {
		return rest_error( new WP_Error( 'evcert_missing_event_id', __( 'Give the "event_id": see events-certificates/get-events.', 'events-certificates' ) ) );
	}
	$event = Events\get( absint( $input['event_id'] ), true );

	return $event ? $event : rest_error( new WP_Error( 'evcert_invalid_event_id', __( 'There is no such event: see events-certificates/get-events.', 'events-certificates' ) ) );
}

/**
 * What the event abilities answer.
 *
 * @param int    $id   Event ID.
 * @param string $done What was done.
 * @return array<string, mixed>
 */
function event_state( $id, $done ) {
	return array(
		'event_id' => (int) $id,
		'done'     => $done,
		'status'   => (string) get_post_status( (int) $id ),
	);
}

/**
 * Moves an event to the Trash (its participants and certificates stay).
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function trash_event( $input ) {
	$event = event_in_any_state( (array) $input );
	if ( is_wp_error( $event ) ) {
		return $event;
	}
	if ( ! Events\trash( (int) $event['id'] ) ) {
		return new WP_Error( 'evcert_not_trashed', __( 'That event is already in the Trash.', 'events-certificates' ), array( 'status' => 400 ) );
	}

	return event_state( $event['id'], 'trashed' );
}

/**
 * Brings an event back from the Trash.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function restore_event( $input ) {
	$event = event_in_any_state( (array) $input );
	if ( is_wp_error( $event ) ) {
		return $event;
	}
	if ( ! Events\untrash( (int) $event['id'] ) ) {
		return new WP_Error( 'evcert_not_in_trash', __( 'That event is not in the Trash.', 'events-certificates' ), array( 'status' => 400 ) );
	}

	return event_state( $event['id'], 'restored' );
}

/**
 * Deletes an event in the Trash for good; it asks for confirm.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function delete_event( $input ) {
	$input = (array) $input;
	$event = event_in_any_state( $input );
	if ( is_wp_error( $event ) ) {
		return $event;
	}
	if ( 'trash' !== get_post_status( (int) $event['id'] ) ) {
		return new WP_Error( 'evcert_not_in_trash', __( 'Only an event in the Trash is deleted: events-certificates/trash-event first.', 'events-certificates' ), array( 'status' => 400 ) );
	}
	if ( empty( $input['confirm'] ) ) {
		return new WP_Error( 'evcert_confirm_required', sprintf( /* translators: %s: the event's name. */ __( 'This deletes the event "%s" for good; it cannot be undone. Its certificates stay valid. Send "confirm": true to do it.', 'events-certificates' ), (string) $event['title'] ), array( 'status' => 400 ) );
	}
	Events\delete( (int) $event['id'] );

	return array(
		'event_id' => (int) $event['id'],
		'done'     => 'deleted',
		'status'   => 'deleted',
	);
}

/**
 * Changes a participant's name and e-mail.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function update_participant( $input ) {
	$input = (array) $input;
	$event = event_of( $input );
	if ( is_wp_error( $event ) ) {
		return $event;
	}
	$person = People\get( (int) ( $input['participant_id'] ?? 0 ) );
	if ( ! $person || (int) $person['event_id'] !== (int) $event['id'] ) {
		return rest_error( new WP_Error( 'evcert_invalid_participant_id', __( 'That participant is not in this event: see events-certificates/get-participants.', 'events-certificates' ) ) );
	}
	$name  = array_key_exists( 'name', $input ) ? (string) $input['name'] : (string) $person['name'];
	$email = array_key_exists( 'email', $input ) ? (string) $input['email'] : (string) $person['email'];
	if ( ! People\update_person( (int) $person['id'], $name, $email ) ) {
		return new WP_Error( 'evcert_missing_name', __( 'A participant needs a name.', 'events-certificates' ), array( 'status' => 400 ) );
	}

	return participant_out( People\get( (int) $person['id'] ) );
}

/**
 * Takes participants out of the event's Trash.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function restore_participants( $input ) {
	$input = (array) $input;
	$event = event_of( $input );
	if ( is_wp_error( $event ) ) {
		return $event;
	}

	return array( 'restored' => (int) People\restore( array_map( 'intval', (array) ( $input['participant_ids'] ?? array() ) ), (int) $event['id'] ) );
}

/**
 * The certificate an ability names by its code, in the Trash or not.
 *
 * @param array<string, mixed> $input Input (code).
 * @return array<string, mixed>|WP_Error
 */
function certificate_in_any_state( array $input ) {
	if ( '' === trim( (string) ( $input['code'] ?? '' ) ) ) {
		return rest_error( new WP_Error( 'evcert_missing_code', __( 'Give the certificate "code".', 'events-certificates' ) ) );
	}
	$cert = Certificates\get_by_code( (string) $input['code'], true );

	return $cert ? $cert : rest_error( new WP_Error( 'evcert_invalid_code', __( 'There is no certificate with that code: see events-certificates/get-certificates.', 'events-certificates' ) ) );
}

/**
 * Corrects a certificate: with verification a new one replaces it (a new code), without it the same one is changed where it is.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function correct_certificate( $input ) {
	$input = (array) $input;
	$cert  = certificate_in_any_state( $input );
	if ( is_wp_error( $cert ) ) {
		return $cert;
	}
	$changes = array_intersect_key( $input, array_flip( array( 'name', 'email', 'hours' ) ) );
	if ( ! $changes ) {
		return new WP_Error( 'evcert_missing_changes', __( 'Say what to change: "name", "email" and/or "hours".', 'events-certificates' ), array( 'status' => 400 ) );
	}
	$new = Certificates\reissue( $cert, $changes );
	if ( is_wp_error( $new ) ) {
		return rest_error( $new );
	}

	return certificate_out( $new );
}

/**
 * Moves a certificate to the Trash: its code stops answering, and it can come back.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function trash_certificate( $input ) {
	$cert = certificate_in_any_state( (array) $input );
	if ( is_wp_error( $cert ) ) {
		return $cert;
	}
	if ( ! Certificates\trash( (int) $cert['id'] ) ) {
		return new WP_Error( 'evcert_not_trashed', __( 'That certificate cannot go to the Trash (it is there already, or it is a draft).', 'events-certificates' ), array( 'status' => 400 ) );
	}

	return certificate_out( Certificates\get( (int) $cert['id'] ) );
}

/**
 * Takes a certificate out of the Trash.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function restore_certificate( $input ) {
	$cert = certificate_in_any_state( (array) $input );
	if ( is_wp_error( $cert ) ) {
		return $cert;
	}
	$back = Certificates\restore( (int) $cert['id'] );
	if ( is_wp_error( $back ) ) {
		return rest_error( $back );
	}

	return certificate_out( Certificates\get( (int) $cert['id'] ) );
}

/**
 * Deletes a certificate in the Trash for good; it asks for confirm.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function delete_certificate( $input ) {
	$input = (array) $input;
	$cert  = certificate_in_any_state( $input );
	if ( is_wp_error( $cert ) ) {
		return $cert;
	}
	if ( 'trash' !== $cert['status'] ) {
		return new WP_Error( 'evcert_not_in_trash', __( 'Only a certificate in the Trash is deleted: events-certificates/trash-certificate first.', 'events-certificates' ), array( 'status' => 400 ) );
	}
	if ( empty( $input['confirm'] ) ) {
		return new WP_Error( 'evcert_confirm_required', __( 'This deletes the certificate for good: its code will not exist any more and it cannot be undone. Send "confirm": true to do it.', 'events-certificates' ), array( 'status' => 400 ) );
	}
	Certificates\delete_permanently( (int) $cert['id'] );

	return array(
		'code' => (string) $cert['code'],
		'done' => 'deleted',
	);
}

/**
 * Runs a tool of Settings > Tools.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function run_tool( $input ) {
	$input = (array) $input;
	$tool  = (string) ( $input['tool'] ?? '' );
	if ( ! isset( Tools\actions()[ $tool ] ) ) {
		return new WP_Error( 'evcert_invalid_tool', sprintf( /* translators: %s: the tools there are. */ __( 'That tool does not exist. Choose one of: %s.', 'events-certificates' ), implode( ', ', array_keys( Tools\actions() ) ) ), array( 'status' => 400 ) );
	}
	// What moves a page to the Trash, or makes a page again, asks first.
	if ( ( 'quick-page' === $tool || ! empty( $input['trash_existing'] ) ) && empty( $input['confirm'] ) ) {
		return new WP_Error( 'evcert_confirm_required', __( 'This moves the current page to the Trash and makes a new one. Send "confirm": true to do it.', 'events-certificates' ), array( 'status' => 400 ) );
	}

	return Tools\run(
		$tool,
		array(
			'trash_existing' => ! empty( $input['trash_existing'] ),
			'make_default'   => ! empty( $input['make_default'] ),
		)
	);
}

/**
 * The data of the site as a bundle (what Export writes, as JSON: the pictures and fonts of a ZIP do not travel).
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function export_data( $input ) {
	$input = (array) $input;
	if ( ! Restrictions\allows( 'export' ) ) {
		return new WP_Error( 'evcert_not_allowed', Restrictions\message( 'export' ), array( 'status' => 403 ) );
	}
	$asked = Bundle\sections( (array) ( $input['sections'] ?? array() ) );
	if ( ! $asked ) {
		return new WP_Error( 'evcert_missing_sections', sprintf( /* translators: %s: the sections there are. */ __( 'Say what to export: "sections", some of %s.', 'events-certificates' ), implode( ', ', Bundle\SECTIONS ) ), array( 'status' => 400 ) );
	}
	$event_id = absint( $input['event_id'] ?? 0 );

	return array(
		'filename' => 'events-certificates-' . gmdate( 'Y-m-d' ) . '.json',
		'bundle'   => Bundle\for_file( Bundle\export( $asked, $event_id ) ),
	);
}

/**
 * Brings a bundle in (what Import does, from JSON): what is there is skipped unless `existing` is "update"; rewriting and the settings ask for confirm.
 *
 * @param array<string, mixed> $input Input.
 * @return array<string, mixed>|WP_Error
 */
function import_data( $input ) {
	$input = (array) $input;
	if ( ! Restrictions\allows( 'import' ) ) {
		return new WP_Error( 'evcert_not_allowed', Restrictions\message( 'import' ), array( 'status' => 403 ) );
	}
	$asked    = Bundle\sections( (array) ( $input['sections'] ?? array() ) );
	$existing = 'update' === ( $input['existing'] ?? 'skip' ) ? 'update' : 'skip';
	if ( ! $asked ) {
		return new WP_Error( 'evcert_missing_sections', sprintf( /* translators: %s: the sections there are. */ __( 'Say what to import: "sections", some of %s.', 'events-certificates' ), implode( ', ', Bundle\SECTIONS ) ), array( 'status' => 400 ) );
	}
	if ( ( 'update' === $existing || in_array( 'settings', $asked, true ) ) && empty( $input['confirm'] ) ) {
		return new WP_Error( 'evcert_confirm_required', __( 'This rewrites what the site already has (data of the same name, or the settings). Send "confirm": true to do it.', 'events-certificates' ), array( 'status' => 400 ) );
	}
	// The file is read as the Import screen reads it: size, depth and schema are checked there.
	require_once ABSPATH . 'wp-admin/includes/file.php';
	$path = wp_tempnam( 'evcert-import.json' );
	if ( ! $path ) {
		return new WP_Error( 'evcert_bundle_size', __( 'That file is too big or cannot be read.', 'events-certificates' ), array( 'status' => 500 ) );
	}
	file_put_contents( $path, (string) wp_json_encode( (array) ( $input['bundle'] ?? array() ) ) ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_system_operations_file_put_contents -- a temporary file the importer reads.
	$bundle = Bundle\read( $path );
	wp_delete_file( $path );
	if ( is_wp_error( $bundle ) ) {
		return rest_error( $bundle );
	}

	return array( 'summary' => Bundle\import( $bundle, $asked, $existing ) );
}

/**
 * Registers the management abilities.
 */
function register_management() {
	$event_id  = array(
		'type'        => 'integer',
		'minimum'     => 1,
		'description' => __( 'The event\'s ID (events-certificates/get-events).', 'events-certificates' ),
	);
	$code      = array(
		'type'        => 'string',
		'pattern'     => CODE_PATTERN,
		'description' => __( 'The certificate code, XXXX-XXXX-XXXX-XXXX.', 'events-certificates' ),
	);
	$confirm   = array(
		'type'        => 'boolean',
		'description' => __( 'true to confirm.', 'events-certificates' ),
	);
	$event_out = array(
		'type'       => 'object',
		'properties' => array(
			'event_id' => array( 'type' => 'integer' ),
			'done'     => array( 'type' => 'string' ),
			'status'   => array( 'type' => 'string' ),
		),
	);
	$object    = static function ( array $properties, array $required = array() ) {
		return array(
			'type'                 => 'object',
			'required'             => $required,
			'properties'           => $properties,
			'additionalProperties' => false,
		);
	};
	$add       = static function ( $name, $label, $description, $input, $callback, $annotations, $output ) {
		register_for_mode(
			'events-certificates/' . $name,
			array(
				'label'               => $label,
				'description'         => $description,
				'category'            => CATEGORY,
				'input_schema'        => $input,
				'output_schema'       => $output,
				'execute_callback'    => __NAMESPACE__ . '\\' . $callback,
				'permission_callback' => __NAMESPACE__ . '\\can_manage',
				'meta'                => meta( $annotations[0], $annotations[1], $annotations[2] ),
			)
		);
	};

	$add( 'trash-event', __( 'Trash an event', 'events-certificates' ), __( 'Moves an event to the Trash; its participants and certificates stay and come back with it (events-certificates/restore-event).', 'events-certificates' ), $object( array( 'event_id' => $event_id ), array( 'event_id' ) ), 'trash_event', array( false, false, true ), $event_out );
	$add( 'restore-event', __( 'Restore an event', 'events-certificates' ), __( 'Takes an event out of the Trash, published again as it was.', 'events-certificates' ), $object( array( 'event_id' => $event_id ), array( 'event_id' ) ), 'restore_event', array( false, false, true ), $event_out );
	$add(
		'delete-event',
		__( 'Delete an event for good', 'events-certificates' ),
		__( 'Deletes an event that is in the Trash, for good: it cannot be undone. Send "confirm": true. Its participants and the certificates already issued are not touched: a certificate stays valid for who has it.', 'events-certificates' ),
		$object(
			array(
				'event_id' => $event_id,
				'confirm'  => $confirm,
			),
			array( 'event_id' )
		),
		'delete_event',
		array( false, true, true ),
		$event_out
	);
	$add(
		'update-participant',
		__( 'Update a participant', 'events-certificates' ),
		__( 'Changes the name and/or e-mail of a participant of an event (certificates already issued keep what they say: correct one with events-certificates/correct-certificate).', 'events-certificates' ),
		$object(
			array(
				'event_id'       => $event_id,
				'participant_id' => array(
					'type'        => 'integer',
					'minimum'     => 1,
					'description' => __( 'The participant\'s ID (events-certificates/get-participants).', 'events-certificates' ),
				),
				'name'           => array( 'type' => 'string' ),
				'email'          => array( 'type' => 'string' ),
			),
			array( 'event_id', 'participant_id' )
		),
		'update_participant',
		array( false, false, true ),
		array( 'type' => 'object' )
	);
	$add(
		'restore-participants',
		__( 'Restore participants', 'events-certificates' ),
		__( 'Takes participants out of the event\'s Trash (events-certificates/remove-participants puts them there).', 'events-certificates' ),
		$object(
			array(
				'event_id'        => $event_id,
				'participant_ids' => array(
					'type'  => 'array',
					'items' => array(
						'type'    => 'integer',
						'minimum' => 1,
					),
				),
			),
			array( 'event_id', 'participant_ids' )
		),
		'restore_participants',
		array( false, false, true ),
		array(
			'type'       => 'object',
			'properties' => array( 'restored' => array( 'type' => 'integer' ) ),
		)
	);
	$add(
		'correct-certificate',
		__( 'Correct a certificate', 'events-certificates' ),
		__( 'Corrects a valid certificate: with verification on, a new one replaces it (a new code, the old one says it was replaced); with it off, the same one is changed where it is. Say the "name", "email" and/or "hours" to change.', 'events-certificates' ),
		$object(
			array(
				'code'  => $code,
				'name'  => array( 'type' => 'string' ),
				'email' => array( 'type' => 'string' ),
				'hours' => array( 'type' => 'number' ),
			),
			array( 'code' )
		),
		'correct_certificate',
		array( false, false, false ),
		certificate_schema()
	);
	$add( 'trash-certificate', __( 'Trash a certificate', 'events-certificates' ), __( 'Moves a certificate to the Trash: its code stops answering, as if there were none, and it can come back (events-certificates/restore-certificate).', 'events-certificates' ), $object( array( 'code' => $code ), array( 'code' ) ), 'trash_certificate', array( false, false, true ), certificate_schema() );
	$add( 'restore-certificate', __( 'Restore a certificate', 'events-certificates' ), __( 'Takes a certificate out of the Trash, back to the status it had. A valid one does not come back when a newer valid one was issued to the same person in the same role meanwhile.', 'events-certificates' ), $object( array( 'code' => $code ), array( 'code' ) ), 'restore_certificate', array( false, false, true ), certificate_schema() );
	$add(
		'delete-certificate',
		__( 'Delete a certificate for good', 'events-certificates' ),
		__( 'Deletes a certificate that is in the Trash, for good: its code will not exist any more and it cannot be undone. Send "confirm": true.', 'events-certificates' ),
		$object(
			array(
				'code'    => $code,
				'confirm' => $confirm,
			),
			array( 'code' )
		),
		'delete_certificate',
		array( false, true, true ),
		array(
			'type'       => 'object',
			'properties' => array(
				'code' => array( 'type' => 'string' ),
				'done' => array( 'type' => 'string' ),
			),
		)
	);
	$add(
		'run-tool',
		__( 'Run a tool', 'events-certificates' ),
		__( 'Runs a tool of Settings > Tools: quick-page (makes the Quick generator\'s page again), verify-page and mine-page (make the verification page and the "Get my certificate" page when missing), templates (the starter templates), tables, addresses and cache. What moves a page to the Trash (quick-page, or trash_existing) needs "confirm": true.', 'events-certificates' ),
		$object(
			array(
				'tool'           => array(
					'type'        => 'string',
					'enum'        => array( 'quick-page', 'verify-page', 'mine-page', 'templates', 'tables', 'addresses', 'cache' ),
					'description' => __( 'The tool.', 'events-certificates' ),
				),
				'trash_existing' => array(
					'type'        => 'boolean',
					'description' => __( 'verify-page and mine-page: also when there is one, move it to the Trash and make a new one.', 'events-certificates' ),
				),
				'make_default'   => array(
					'type'        => 'boolean',
					'description' => __( 'templates: make Basic the default template and Meetup the Quick generator\'s.', 'events-certificates' ),
				),
				'confirm'        => $confirm,
			),
			array( 'tool' )
		),
		'run_tool',
		array( false, true, true ),
		array(
			'type'       => 'object',
			'properties' => array(
				'status'  => array( 'type' => 'string' ),
				'message' => array( 'type' => 'string' ),
			),
		)
	);

	$sections = array(
		'type'        => 'array',
		'items'       => array(
			'type' => 'string',
			'enum' => Bundle\SECTIONS,
		),
		'minItems'    => 1,
		'description' => __( 'templates, events, people, certificates and/or settings; people need the events, certificates need both (they come along).', 'events-certificates' ),
	);
	$add(
		'export-data',
		__( 'Export the data', 'events-certificates' ),
		__( 'Exports data of the site as a bundle in JSON, what Settings > Export writes: templates, events, people, certificates and/or settings (the signature, pictures and fonts of a ZIP do not travel). Give "event_id" for one event and what hangs from it. Bring it to another site with events-certificates/import-data.', 'events-certificates' ),
		$object(
			array(
				'sections' => $sections,
				'event_id' => $event_id,
			),
			array( 'sections' )
		),
		'export_data',
		array( true, false, true ),
		array(
			'type'       => 'object',
			'properties' => array(
				'filename' => array( 'type' => 'string' ),
				'bundle'   => array( 'type' => 'object' ),
			),
		)
	);
	$add(
		'import-data',
		__( 'Import data', 'events-certificates' ),
		__( 'Brings in a bundle (what events-certificates/export-data gave, or an Export file read as JSON): the sections you choose, and what is there already is skipped. With existing "update" what has the same name is rewritten, and the settings section rewrites the settings: both need "confirm": true. Answers how many were added, updated and skipped, and the conflicts.', 'events-certificates' ),
		$object(
			array(
				'bundle'   => array(
					'type'        => 'object',
					'description' => __( 'The bundle.', 'events-certificates' ),
				),
				'sections' => $sections,
				'existing' => array(
					'type'        => 'string',
					'enum'        => array( 'skip', 'update' ),
					'default'     => 'skip',
					'description' => __( 'skip: leave what is there; update: rewrite what has the same name.', 'events-certificates' ),
				),
				'confirm'  => $confirm,
			),
			array( 'bundle', 'sections' )
		),
		'import_data',
		array( false, true, false ),
		array(
			'type'       => 'object',
			'properties' => array( 'summary' => array( 'type' => 'object' ) ),
		)
	);
}
