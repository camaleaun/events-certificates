<?php
/**
 * The templates through the REST API of WordPress: what the screen refuses, the API refuses too.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Designs;
use WP_REST_Request;

/**
 * The default template cannot be trashed or deleted through the API (the Templates screen refuses it: there is always a template for everyone).
 */
class DesignsRestTest extends Test_Case {

	/**
	 * Deletes a template through the API as an administrator.
	 *
	 * @param int  $id    Template ID.
	 * @param bool $force Delete for good.
	 * @return \WP_REST_Response
	 */
	private function delete( $id, $force = false ) {
		wp_set_current_user( 1 );
		$request = new WP_REST_Request( 'DELETE', '/wp/v2/evcert-designs/' . $id );
		$request->set_param( 'force', $force );

		return rest_do_request( $request );
	}

	/**
	 * The default template stays, trashed or not; another one goes.
	 */
	public function test_the_default_template_cannot_be_deleted_through_the_api() {
		$default = Designs\site_design_id();
		$this->assertGreaterThan( 0, $default );

		$trash = $this->delete( $default );
		$this->assertTrue( $trash->is_error() || $trash->get_status() >= 400, 'Trashing the default is refused.' );
		$this->assertNotSame( 'trash', get_post_status( $default ) );

		$gone = $this->delete( $default, true );
		$this->assertTrue( $gone->is_error() || $gone->get_status() >= 400, 'Deleting the default for good is refused.' );
		$this->assertNotNull( get_post( $default ) );

		$other = wp_insert_post(
			array(
				'post_type'   => Designs\POST_TYPE,
				'post_status' => 'publish',
			)
		);
		$this->assertSame( 200, $this->delete( $other )->get_status(), 'Another template goes to the Trash.' );
		$this->assertSame( 'trash', get_post_status( $other ) );
	}
}
