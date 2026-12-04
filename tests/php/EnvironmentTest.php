<?php
/**
 * Public or not: whether certificates get authenticity.
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Environment;

/**
 * Environment tests.
 */
class EnvironmentTest extends Test_Case {

	/**
	 * Host reasons only: the dev site's own environment type must not count.
	 *
	 * @param string $url Site address.
	 * @return string[]
	 */
	private function host_reasons( $url ) {
		return array_values( array_diff( Environment\non_public_reasons( $url ), array( 'playground', 'local-environment' ) ) );
	}

	public function test_public_hosts() {
		foreach ( array( 'https://saopaulo.wordcamp.org/2026/', 'https://wp-brasil.org', 'https://events.wordpress.org/curitiba/', 'http://8.8.8.8/' ) as $url ) {
			$this->assertSame( array(), $this->host_reasons( $url ), $url );
		}
	}

	public function test_local_hosts() {
		foreach ( array( 'http://localhost:8920', 'http://site.local', 'https://wp.test', 'http://intranet', 'http://a.localhost', 'http://x.example', 'http://box.home.arpa' ) as $url ) {
			$this->assertSame( array( 'local-host' ), $this->host_reasons( $url ), $url );
		}
	}

	public function test_private_and_loopback_ips() {
		foreach ( array( 'http://127.0.0.1:8080', 'http://192.168.0.10', 'http://10.1.2.3', 'http://172.16.0.1', 'http://[::1]/' ) as $url ) {
			$this->assertSame( array( 'private-ip' ), $this->host_reasons( $url ), $url );
		}
	}

	public function test_force_public_setting_and_filter() {
		$forced = static function () {
			return array( 'force_public' => true );
		};
		add_filter( 'pre_option_' . \EventsCertificate\Settings\OPTION, $forced );
		$this->assertTrue( Environment\is_public() );

		add_filter( 'evcert_is_public_site', '__return_false' ); // phpcs:ignore WordPress.NamingConventions.PrefixAllGlobals.NonPrefixedHooknameFound -- the plugin's own hook.
		$this->assertFalse( Environment\is_public() );
		remove_filter( 'evcert_is_public_site', '__return_false' );
		remove_filter( 'pre_option_' . \EventsCertificate\Settings\OPTION, $forced );
	}

	public function test_this_dev_site_is_not_public() {
		$this->assertFalse( Environment\is_public() );
	}

	/**
	 * What the PDF and the QR code need (the bundled libraries and the PHP extensions dom, mbstring and iconv) is checked before use:
	 * on the plugin's screens and on Plugins a notice says what is missing; nowhere else (the plugin review, Guideline 11).
	 */
	public function test_a_missing_requirement_is_told_on_the_plugin_screens_only() {
		wp_set_current_user( 1 );
		$this->assertSame( array(), Environment\missing_requirements(), 'This site has all of them.' );

		$missing = static function () {
			return array( 'dom' );
		};
		add_filter( 'evcert_missing_requirements', $missing );
		require_once ABSPATH . 'wp-admin/includes/screen.php'; // The admin has it; the tests run outside it.
		require_once ABSPATH . 'wp-admin/includes/class-wp-screen.php';
		$notice    = static function ( $screen ) {
			$GLOBALS['current_screen'] = \WP_Screen::get( $screen ); // phpcs:ignore WordPress.WP.GlobalVariablesOverride.Prohibited -- the screen without the current_screen action: only the notice is tested.
			ob_start();
			Environment\requirements_notice();
			return (string) ob_get_clean();
		};
		$plugins   = $notice( 'plugins' );
		$dashboard = $notice( 'dashboard' );
		$ours      = $notice( 'toplevel_page_evcert-certificates' );
		remove_filter( 'evcert_missing_requirements', $missing );
		unset( $GLOBALS['current_screen'] );

		$this->assertStringContainsString( 'dom', $plugins );
		$this->assertStringContainsString( 'notice-error', $plugins );
		$this->assertStringContainsString( 'dom', $ours );
		$this->assertSame( '', $dashboard, 'Not on the screens of WordPress.' );
	}

	/**
	 * Making a PDF without what it needs stops with a message, not a fatal error.
	 */
	public function test_a_pdf_without_its_requirements_stops_with_a_message() {
		$missing = static function () {
			return array( 'mbstring' );
		};
		$handler = static function () {
			return static function ( $message ) {
				throw new \RuntimeException( is_string( $message ) ? $message : 'stopped' ); // phpcs:ignore WordPress.Security.EscapeOutput.ExceptionNotEscaped -- caught by the test.
			};
		};
		add_filter( 'evcert_missing_requirements', $missing );
		add_filter( 'wp_die_handler', $handler );
		try {
			\EventsCertificate\Render\pdf_many( array() );
			$this->fail( 'The PDF was made.' );
		} catch ( \RuntimeException $e ) {
			$this->assertStringContainsString( 'mbstring', $e->getMessage() );
		} finally {
			remove_filter( 'evcert_missing_requirements', $missing );
			remove_filter( 'wp_die_handler', $handler );
		}
	}
}
