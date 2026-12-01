<?php
/**
 * The color of a drawing: its own, the one it takes from its group, or none (docs/decisions/0101).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Render;

/**
 * Drawing color tests.
 */
class DrawingColorTest extends Test_Case {

	/**
	 * The SVGs a group draws, written out.
	 *
	 * @param array<string, mixed>             $group    The group's own keys.
	 * @param array<int, array<string, mixed>> $children What is in it.
	 * @param array<string, mixed>             $values   The values (the signer's signature).
	 * @return string
	 */
	private function html( array $group, array $children, array $values = array() ) {
		$el     = $group + array(
			'type'     => 'group',
			'x'        => 0,
			'y'        => 0,
			'w'        => 200,
			'h'        => 100,
			'children' => $children,
		);
		$design = array(
			'page'     => array(
				'w'    => 800,
				'h'    => 600,
				'safe' => 0,
			),
			'colors'   => array(),
			'elements' => array( $el ),
		);
		$html   = Render\element_html(
			$el,
			$design,
			$values,
			array(
				'mode'    => 'light',
				'for_pdf' => true,
			)
		);
		preg_match_all( '~data:image/svg\+xml;base64,([A-Za-z0-9+/=]+)~', $html, $m );
		foreach ( $m[1] as $one ) {
			$html .= "\n" . (string) base64_decode( $one ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- Reads the picture the page embeds.
		}

		return $html;
	}

	/**
	 * A drawing with one path.
	 *
	 * @param string               $id    Id.
	 * @param array<string, mixed> $extra More keys (color, paths).
	 * @return array<string, mixed>
	 */
	private function svg( $id, array $extra = array() ) {
		return $extra + array(
			'id'    => $id,
			'type'  => 'svg',
			'x'     => 0,
			'y'     => 0,
			'w'     => 24,
			'h'     => 24,
			'vw'    => 24,
			'vh'    => 24,
			'paths' => array( array( 'd' => 'M0 0L1 0L1 1Z' ) ),
		);
	}

	public function test_a_drawing_with_no_color_of_its_own_takes_the_color_of_its_group() {
		foreach ( array( null, '', 'currentColor', 'CURRENTCOLOR' ) as $own ) {
			$html = $this->html( array( 'color' => '#ff0000' ), array( $this->svg( 's', null === $own ? array() : array( 'color' => $own ) ) ) );
			$this->assertStringContainsString( 'fill="#ff0000"', $html, 'color ' . wp_json_encode( $own ) );
		}
	}

	public function test_a_drawing_keeps_its_own_color_and_an_explicit_none() {
		$html = $this->html( array( 'color' => '#ff0000' ), array( $this->svg( 's', array( 'color' => '#0000ff' ) ) ) );
		$this->assertStringContainsString( 'fill="#0000ff"', $html );
		$none = $this->html( array( 'color' => '#ff0000' ), array( $this->svg( 'n', array( 'color' => '#00000000' ) ) ) );
		$this->assertStringContainsString( 'fill="none"', $none );
		$this->assertStringNotContainsString( 'fill="#ff0000"', $none );
	}

	public function test_a_drawing_on_the_page_with_no_color_is_the_text_color_not_none() {
		foreach ( array( null, '', 'currentColor' ) as $own ) {
			$design = array(
				'page'     => array(
					'w'    => 800,
					'h'    => 600,
					'safe' => 0,
				),
				'colors'   => array(),
				'elements' => array(),
			);
			$el     = $this->svg( 's', null === $own ? array() : array( 'color' => $own ) );
			$html   = Render\element_html(
				$el,
				$design,
				array(),
				array(
					'mode'    => 'light',
					'for_pdf' => true,
				)
			);
			preg_match( '~data:image/svg\+xml;base64,([A-Za-z0-9+/=]+)~', $html, $m );
			$svg = (string) base64_decode( $m[1] ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- Reads the picture the page embeds.
			$this->assertStringContainsString( 'fill="#000000"', $svg, 'color ' . wp_json_encode( $own ) );
		}
	}

	public function test_a_path_with_currentcolor_or_no_fill_is_the_color_of_its_drawing() {
		$paths = array(
			array(
				'd'    => 'M0 0L1 0L1 1Z',
				'fill' => 'currentColor',
			),
			array(
				'd'    => 'M2 2L3 2L3 3Z',
				'fill' => '#00ff00',
			),
		);
		$html  = $this->html(
			array(),
			array(
				$this->svg(
					's',
					array(
						'color' => '#0000ff',
						'paths' => $paths,
					)
				),
			)
		);
		$this->assertStringContainsString( 'fill="#0000ff"', $html, 'currentColor is the color of the drawing, not the text color.' );
		$this->assertStringContainsString( 'fill="#00ff00"', $html );
		$grouped = $this->html( array( 'color' => '#ff0000' ), array( $this->svg( 's', array( 'paths' => $paths ) ) ) );
		$this->assertStringContainsString( 'fill="#ff0000"', $grouped, 'a drawing that takes its group\'s color: its paths do too.' );
	}

	public function test_a_signature_in_a_colored_group_takes_its_color() {
		$signature = wp_json_encode(
			array(
				'vw'    => 24,
				'vh'    => 24,
				'paths' => array( array( 'd' => 'M0 0L1 0L1 1Z' ) ),
			)
		);
		$html      = $this->html(
			array( 'color' => '#ff0000' ),
			array(
				array(
					'id'   => 'sig',
					'type' => 'signature',
					'x'    => 0,
					'y'    => 0,
					'w'    => 24,
					'h'    => 24,
				),
			),
			array( 'signature' => $signature )
		);
		$this->assertStringContainsString( 'fill="#ff0000"', $html );
	}
}
