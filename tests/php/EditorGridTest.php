<?php
/**
 * Grid is out of the editor's screens by default and kept in the code: the option and the filter `evcert_editor_grid` turn it on.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\AdminApp;

/**
 * Editor grid flag tests.
 */
class EditorGridTest extends Test_Case {

	/**
	 * Off by default.
	 */
	public function test_grid_is_off_by_default() {
		$this->assertFalse( AdminApp\grid_enabled() );
	}

	/**
	 * The option brings it back.
	 */
	public function test_the_option_turns_it_on() {
		update_option( 'evcert_editor_grid', 1 );
		$this->assertTrue( AdminApp\grid_enabled() );
		delete_option( 'evcert_editor_grid' );
		$this->assertFalse( AdminApp\grid_enabled() );
	}

	/**
	 * The filter decides last, whatever the option says.
	 */
	public function test_the_filter_decides() {
		add_filter( 'evcert_editor_grid', '__return_true' );
		$this->assertTrue( AdminApp\grid_enabled() );
		remove_filter( 'evcert_editor_grid', '__return_true' );

		update_option( 'evcert_editor_grid', 1 );
		add_filter( 'evcert_editor_grid', '__return_false' );
		$this->assertFalse( AdminApp\grid_enabled() );
		remove_filter( 'evcert_editor_grid', '__return_false' );
		delete_option( 'evcert_editor_grid' );
	}
}
