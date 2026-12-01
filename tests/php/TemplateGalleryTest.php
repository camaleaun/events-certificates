<?php
/**
 * The templates the site offers to download (site/public/templates/*.html, made by bin/gallery.php): they are what the editor's Export writes today, they say nothing of a person who did not agree, and an
 * agent can make each one through the abilities and get the same template back (docs/decisions/0064).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Designs;

/**
 * Template gallery tests.
 */
class TemplateGalleryTest extends Test_Case {

	/**
	 * The user before the test.
	 *
	 * @var int
	 */
	private $user = 0;

	/**
	 * Templates made by the test.
	 *
	 * @var int[]
	 */
	private $made = array();

	/**
	 * As an administrator.
	 */
	protected function set_up() {
		parent::set_up();
		if ( ! function_exists( 'wp_get_ability' ) ) {
			$this->markTestSkipped( 'No Abilities API.' );
		}
		$this->user = get_current_user_id();
		wp_set_current_user(
			(int) get_users(
				array(
					'role'   => 'administrator',
					'number' => 1,
					'fields' => 'ID',
				)
			)[0]
		);
	}

	/**
	 * Takes back what was made.
	 */
	protected function tear_down() {
		foreach ( $this->made as $id ) {
			wp_delete_post( $id, true );
		}
		wp_set_current_user( $this->user );
		parent::tear_down();
	}

	/**
	 * The files.
	 *
	 * @return array<string, string> Name => path.
	 */
	private function files() {
		$files = glob( dirname( __DIR__, 2 ) . '/site/public/templates/certificate.*.html' );
		if ( ! $files ) {
			$this->markTestSkipped( 'The site is not in this package.' );
		}
		$out = array();
		foreach ( $files as $path ) {
			$out[ basename( $path ) ] = $path;
		}

		return $out;
	}

	/**
	 * Runs an ability through REST, with the method its annotations ask for.
	 *
	 * @param string     $name  Ability.
	 * @param array|null $input Input.
	 * @return \WP_REST_Response
	 */
	private function run_ability( $name, $input = null ) {
		$annotations = wp_get_ability( $name )->get_meta()['annotations'];
		$method      = $annotations['readonly'] ? 'GET' : ( $annotations['destructive'] && $annotations['idempotent'] ? 'DELETE' : 'POST' );
		$request     = new \WP_REST_Request( $method, '/wp-abilities/v1/abilities/' . $name . '/run' );
		if ( null !== $input ) {
			if ( 'POST' === $method ) {
				$request->set_header( 'content-type', 'application/json' );
				$request->set_body( wp_json_encode( array( 'input' => $input ) ) );
			} else {
				$request->set_query_params( array( 'input' => $input ) );
			}
		}

		return rest_do_request( $request );
	}

	/**
	 * A file is what the editor writes for it now: read and written again it is the same (so a change of the Export, of camaleaun/draw or of the cleaning shows here: run bin/gallery.php).
	 */
	public function test_a_file_is_what_the_export_writes_now() {
		foreach ( $this->files() as $name => $path ) {
			$markup = (string) file_get_contents( $path ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- a file of the repository.
			$design = Designs\decode( $markup );
			$this->assertIsArray( $design, $name );
			$this->assertSame( $markup, Designs\content( $design ), "$name is not what the Export writes now: run bin/gallery.php, then node scripts/templates.mjs in site/." );
		}
	}

	/**
	 * The two starters are what the plugin starts a site with.
	 */
	public function test_the_starters_are_the_plugin_s() {
		$files = $this->files();
		$this->assertSame( Designs\content( Designs\basic() ), (string) file_get_contents( $files['certificate.basic.html'] ), 'Basic: run bin/gallery.php.' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$this->assertSame( Designs\content( Designs\meetup() ), (string) file_get_contents( $files['certificate.meetup-wordpress.html'] ), 'Meetup: run bin/gallery.php.' ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
	}

	/**
	 * What is public says nothing of who did not agree: the template for the wcbr26 site has no Verification block and no one's name or signature.
	 */
	public function test_nothing_of_a_person_who_did_not_agree() {
		$wcbr = (string) file_get_contents( $this->files()['certificate.wordcamp-brasil-2026.html'] ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
		$this->assertStringNotContainsString( 'certificate-verification', $wcbr, 'The wcbr26 template has no Verification.' );
		$this->assertStringNotContainsString( 'Christian', $wcbr );
		$this->assertStringNotContainsString( "van 't Hof", $wcbr );
	}

	/**
	 * An agent makes each template through the abilities, two ways (the file as it is, and the markup read back and written again), and it is the template of the file: the same file back, the same page drawn.
	 */
	public function test_each_template_is_made_through_the_abilities() {
		foreach ( $this->files() as $name => $path ) {
			$markup = (string) file_get_contents( $path ); // phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents
			$mine   = $this->run_ability(
				'events-certificates/import-template',
				array(
					'markup' => $markup,
					'title'  => "Gallery: $name",
				)
			);
			$this->assertSame( 200, $mine->get_status(), $name );
			$one          = $mine->get_data();
			$this->made[] = $one['id'];
			$this->assertSame( array(), $one['removed'], "$name: nothing was dropped on the way in." );
			$this->assertSame( $markup, $this->run_ability( 'events-certificates/export-template', array( 'id' => $one['id'] ) )->get_data()['markup'], "$name comes back as the same file." );

			// The markup read back and written as a new template, the way an agent that reads a template and writes another does.
			$read = $this->run_ability( 'events-certificates/get-template', array( 'id' => $one['id'] ) )->get_data()['markup'];
			$two  = $this->run_ability(
				'events-certificates/create-template',
				array(
					'title'  => "Gallery copy: $name",
					'markup' => $read,
				)
			);
			$this->assertSame( 200, $two->get_status(), $name );
			$this->made[] = $two->get_data()['id'];
			$this->assertSame( array(), $two->get_data()['removed'], "$name: nothing was dropped in the second way either." );
			$this->assertSame( $markup, $this->run_ability( 'events-certificates/export-template', array( 'id' => $two->get_data()['id'] ) )->get_data()['markup'], "$name read and written again is the same file." );

			$html_one = $this->run_ability( 'events-certificates/render-template', array( 'id' => $one['id'] ) )->get_data()['html'];
			$html_two = $this->run_ability( 'events-certificates/render-template', array( 'id' => $two->get_data()['id'] ) )->get_data()['html'];
			$this->assertNotSame( '', $html_one );
			$this->assertSame( $html_one, $html_two, "$name is drawn the same both ways." );
		}
	}
}
