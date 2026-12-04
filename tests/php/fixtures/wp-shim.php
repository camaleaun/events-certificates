<?php
/**
 * The few WordPress functions the patched third-party libraries call (patches/composer), for the tests that load the
 * libraries in a bare PHP process (DepsTest). Inside WordPress the real ones are used.
 *
 * @package EventsCertificate
 */

// phpcs:disable WordPress.WP.AlternativeFunctions, WordPress.NamingConventions.PrefixAllGlobals -- WordPress's own names, outside WordPress.

if ( ! defined( 'ABSPATH' ) ) {
	define( 'ABSPATH', __DIR__ . '/' );
}
if ( ! function_exists( 'esc_html' ) ) {
	/**
	 * Escapes HTML.
	 *
	 * @param mixed $text Text.
	 * @return string
	 */
	function esc_html( $text ) {
		return htmlspecialchars( (string) $text, ENT_QUOTES, 'UTF-8' );
	}
}
if ( ! function_exists( 'wp_strip_all_tags' ) ) {
	/**
	 * Strips the tags.
	 *
	 * @param string $text Text.
	 * @return string
	 */
	function wp_strip_all_tags( $text ) {
		return trim( strip_tags( (string) preg_replace( '@<(script|style)[^>]*?>.*?</\\1>@si', '', (string) $text ) ) );
	}
}
if ( ! function_exists( 'wp_is_writable' ) ) {
	/**
	 * Whether a path is writable.
	 *
	 * @param string $path Path.
	 * @return bool
	 */
	function wp_is_writable( $path ) {
		return is_writable( $path );
	}
}
