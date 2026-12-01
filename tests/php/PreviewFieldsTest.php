<?php
/**
 * The sample values the editor lets you change (Preview data): which fields, and the filter that changes them.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\AdminApp;

/**
 * Preview fields tests.
 */
class PreviewFieldsTest extends Test_Case {

	/**
	 * The default fields: the label the row shows and, apart, the longer title of its popover.
	 */
	public function test_defaults() {
		$fields = AdminApp\preview_fields();

		$this->assertSame( array( 'name', 'event', 'location', 'hours' ), array_keys( $fields ) );
		$this->assertSame( 'Workload', $fields['hours']['label'], 'The row says Workload, not Workload (hours).' );
		$this->assertSame( 'Workload (hours)', $fields['hours']['title'], 'The popover keeps the unit.' );
		foreach ( array( 'role', 'details', 'signer_name', 'signer_role' ) as $gone ) {
			$this->assertArrayNotHasKey( $gone, $fields );
		}
	}

	/**
	 * The Quick generator's template shows what the Quick generator fills: the participant, the event, who signs and their role.
	 */
	public function test_the_quick_generators_template_shows_what_the_quick_generator_fills() {
		$fields = AdminApp\preview_fields( \EventsCertificate\Designs\quick_design_id() );

		$this->assertSame( array( 'name', 'event', 'signer_name', 'signer_role' ), array_keys( $fields ) );
		$this->assertSame( 'Signer', $fields['signer_name']['label'] );
		$this->assertSame( 'Signer role', $fields['signer_role']['label'] );
	}

	/**
	 * The filter is told which template the list is for.
	 */
	public function test_the_filter_gets_the_template() {
		$seen = array();
		$spy  = static function ( $fields, $design_id ) use ( &$seen ) {
			$seen[] = $design_id;
			return $fields;
		};
		add_filter( 'evcert_editor_preview_fields', $spy, 10, 2 );
		AdminApp\preview_fields( 123 );
		remove_filter( 'evcert_editor_preview_fields', $spy, 10 );

		$this->assertSame( array( 123 ), $seen );
	}

	/**
	 * A filter brings back what the plugin leaves out.
	 */
	public function test_filter_brings_a_field_back() {
		$add = static function ( $fields ) {
			$fields['role']    = array( 'label' => 'Role' );
			$fields['details'] = array( 'label' => 'Details' );
			return $fields;
		};
		add_filter( 'evcert_editor_preview_fields', $add );
		$fields = AdminApp\preview_fields();
		remove_filter( 'evcert_editor_preview_fields', $add );

		$this->assertSame( 'Role', $fields['role']['label'] );
		$this->assertSame( 'Details', $fields['details']['label'] );
		$this->assertArrayHasKey( 'name', $fields, 'The others stay.' );
	}

	/**
	 * A filter that returns what is not a list of fields does not break the panel: the defaults are used.
	 */
	public function test_a_bad_filter_result_falls_back() {
		$bad    = static fn () => 'nope';
		add_filter( 'evcert_editor_preview_fields', $bad );
		$fields = AdminApp\preview_fields();
		remove_filter( 'evcert_editor_preview_fields', $bad );

		$this->assertSame( array( 'name', 'event', 'location', 'hours' ), array_keys( $fields ) );
	}

	/**
	 * A field with no label gets its key as the label, and one that is not an array is dropped.
	 */
	public function test_fields_are_cleaned() {
		$messy = static function ( $fields ) {
			$fields['x'] = array();
			$fields['y'] = 'text';
			return $fields;
		};
		add_filter( 'evcert_editor_preview_fields', $messy );
		$fields = AdminApp\preview_fields();
		remove_filter( 'evcert_editor_preview_fields', $messy );

		$this->assertSame( 'x', $fields['x']['label'] );
		$this->assertArrayNotHasKey( 'y', $fields );
	}
}
