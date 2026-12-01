<?php
/**
 * Preview in a new tab: placeholders, preview data.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Preview;
use EventsCertificate\Render;

/**
 * Preview tests.
 */
class PreviewTest extends Test_Case {

	/**
	 * The preview shows the placeholder code and the design's preview data.
	 */
	public function test_values() {
		$values = Preview\values(
			array(
				'sample' => array(
					'event' => 'WordCamp Sample',
					'code'  => 'IGNORED',
					'name'  => '',
				),
			)
		);
		$this->assertSame( Preview\SAMPLE_CODE, $values['code'] );
		$this->assertSame( 'WordCamp Sample', $values['event'] );
		$this->assertNotSame( '', $values['name'] );
	}

	/**
	 * The preview has its PDF: the same address with format=pdf (and the language, when it is not the site's).
	 */
	public function test_the_preview_has_a_pdf_address() {
		$this->assertStringContainsString( 'preview=1', Preview\url( '', 'pdf' ) );
		$this->assertStringContainsString( 'format=pdf', Preview\url( '', 'pdf' ) );
		$this->assertStringNotContainsString( 'format=', Preview\url() );
	}

	/**
	 * The dock of the preview page has the PDF tool, for the language the page is in.
	 */
	public function test_the_dock_of_the_preview_has_the_pdf() {
		$before = get_current_user_id();
		wp_set_current_user(
			(int) get_users(
				array(
					'role'   => 'administrator',
					'number' => 1,
					'fields' => 'ID',
				)
			)[0]
		);
		set_transient(
			Preview\key( get_current_user_id() ),
			array(
				'page'     => array(
					'w' => 300,
					'h' => 200,
				),
				'elements' => array(),
			),
			60
		);
		ob_start();
		Preview\render( 'en_US' );
		$html = (string) ob_get_clean();
		$this->assertStringContainsString( 'format=pdf', $html );
		$this->assertStringContainsString( 'evcert-dock__tool', $html );
		delete_transient( Preview\key( get_current_user_id() ) );
		wp_set_current_user( $before );
	}

	/**
	 * The PDF of the preview is the stored design drawn with the preview data, with no verification (its code is a placeholder).
	 */
	public function test_the_pdf_of_the_preview() {
		$design = array(
			'page'     => array(
				'w' => 300,
				'h' => 200,
			),
			'elements' => array(
				array(
					'id'   => 'r',
					'type' => 'rect',
					'x'    => 10,
					'y'    => 10,
					'w'    => 50,
					'h'    => 50,
					'fill' => '#3858e9',
				),
			),
		);
		$bytes  = Preview\pdf( $design, '' );
		$this->assertStringStartsWith( '%PDF', $bytes );
	}

	/**
	 * The preview opens in the language the editor is editing: a language of the site adds it to the address, the site's own or an unknown one gives the plain address.
	 */
	public function test_the_preview_address_follows_the_language() {
		$design = array(
			'page'     => array(
				'w' => 100,
				'h' => 100,
			),
			'elements' => array(),
		);
		$ask    = static function ( $locale ) use ( $design ) {
			$request = new \WP_REST_Request( 'POST', '/evcert/v1/preview' );
			$request->set_param( 'design', $design );
			$request->set_param( 'locale', $locale );

			return Preview\store( $request )['url'];
		};
		// The site added Portuguese and English.
		$added = static function () {
			return array( 'languages' => array( 'pt_BR', 'en_US' ) ) + \EventsCertificate\Settings\defaults();
		};
		add_filter( 'pre_option_' . \EventsCertificate\Settings\OPTION, $added, 2 );
		add_filter(
			'evcert_installed_languages',
			static function () {
				return array( 'pt_BR', 'en_US' );
			}
		);
		$other = array_values( array_diff( \EventsCertificate\Verify\locales(), array( get_locale() ) ) );
		$this->assertNotEmpty( $other, 'The site offers another language.' );
		$this->assertStringContainsString( 'evcert_lang=' . $other[0], $ask( $other[0] ) );
		$this->assertStringNotContainsString( 'evcert_lang', $ask( get_locale() ) );
		$this->assertStringNotContainsString( 'evcert_lang', $ask( 'xx_XX' ) );
		$this->assertStringNotContainsString( 'evcert_lang', $ask( '' ) );
		remove_filter( 'pre_option_' . \EventsCertificate\Settings\OPTION, $added, 2 );
		remove_all_filters( 'evcert_installed_languages' );
	}

	/**
	 * In a preview the QR code and the code show, even on a site that isn't public.
	 */
	public function test_placeholders_on_non_public_sites() {
		$design = array(
			'page'   => array(
				'w'  => 100,
				'h'  => 100,
				'bg' => '#fff',
			),
			'colors' => array(
				'text' => array(
					'light' => '#000',
					'dark'  => '#fff',
				),
			),
		);
		$qr     = array(
			'type' => 'qr',
			'x'    => 0,
			'y'    => 0,
			'w'    => 10,
			'h'    => 10,
		);
		$values = Preview\values( array() );

		add_filter( 'evcert_is_public_site', '__return_false' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- the plugin's own hook.
		$this->assertSame( '', Render\element_html( $qr, $design, $values, array( 'mode' => 'light' ) ) );
		$this->assertStringContainsString(
			'<img',
			Render\element_html(
				$qr,
				$design,
				$values,
				array(
					'mode'    => 'light',
					'preview' => true,
				)
			)
		);
		remove_filter( 'evcert_is_public_site', '__return_false' );
	}
}
