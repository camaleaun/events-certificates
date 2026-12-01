<?php
/**
 * The manifest of what a person does and which ability does it (docs/parity.json, docs/decisions/0064): it lists only abilities that exist, every ability is in it, and an action with none says why.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Abilities;

/**
 * Parity tests.
 */
class ParityTest extends Test_Case {

	/**
	 * The manifest.
	 *
	 * @return array<int, array<string, mixed>>
	 */
	private function actions() {
		$file = dirname( __DIR__, 2 ) . '/docs/parity.json';
		if ( ! is_readable( $file ) ) {
			$this->markTestSkipped( 'The docs are not in this package.' );
		}
		$json = json_decode( (string) file_get_contents( $file ), true ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file of the repository.
		$this->assertIsArray( $json['actions'] ?? null );

		return $json['actions'];
	}

	/**
	 * Every ability the manifest names exists where the site has it (an ability of events does not in a site with CampTix).
	 */
	public function test_the_abilities_it_names_exist() {
		if ( ! function_exists( 'wp_get_ability' ) ) {
			$this->markTestSkipped( 'No Abilities API.' );
		}
		foreach ( $this->actions() as $row ) {
			foreach ( array_filter( array_merge( array( $row['ability'] ?? null ), $row['also'] ?? array() ) ) as $name ) {
				// The two imports exist only where their plugin is active.
				if ( Abilities\exists_in_mode( $name ) && ! in_array( $name, array( 'events-certificates/import-wordcamp-people', 'events-certificates/import-gatherpress-event' ), true ) ) {
					$this->assertArrayHasKey( $name, wp_get_abilities(), $name . ' (' . $row['action'] . ') is not registered.' );
				}
			}
		}
	}

	/**
	 * Every ability there is does something the manifest lists: a new ability is a new line in it.
	 */
	public function test_every_ability_is_in_it() {
		if ( ! function_exists( 'wp_get_abilities' ) ) {
			$this->markTestSkipped( 'No Abilities API.' );
		}
		$named = array();
		foreach ( $this->actions() as $row ) {
			foreach ( array_filter( array_merge( array( $row['ability'] ?? null ), $row['also'] ?? array() ) ) as $name ) {
				$named[ $name ] = true;
			}
		}
		foreach ( array_keys( wp_get_abilities() ) as $name ) {
			if ( 0 === strpos( $name, 'events-certificates/' ) ) {
				$this->assertArrayHasKey( $name, $named, $name . ' is not in docs/parity.json: say which action of the interface it does.' );
			}
		}
	}

	/**
	 * An action with no ability says why.
	 */
	public function test_an_action_with_no_ability_says_why() {
		foreach ( $this->actions() as $row ) {
			if ( empty( $row['ability'] ) ) {
				$this->assertNotEmpty( $row['note'] ?? '', $row['action'] . ' has no ability and no note.' );
			}
		}
	}

	/**
	 * Every setting is in the settings ability or is said not to be (delete_data is for a person).
	 */
	public function test_every_setting_can_be_read() {
		if ( ! function_exists( 'wp_get_ability' ) ) {
			$this->markTestSkipped( 'No Abilities API.' );
		}
		$read = array_keys( Abilities\settings_schema()['properties'] );
		foreach ( array_keys( \EventsCertificate\Settings\defaults() ) as $key ) {
			$this->assertContains( $key, $read, "The setting $key is not in get-settings." );
		}
	}
}
