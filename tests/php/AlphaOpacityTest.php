<?php
/**
 * A color's alpha and a block's opacity multiply once (docs/decisions/0095).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Render;

/**
 * Alpha × opacity tests.
 */
class AlphaOpacityTest extends Test_Case {

	/**
	 * The markup of one element for the PDF.
	 *
	 * @param array<string, mixed> $el     Element.
	 * @param array<string, mixed> $colors The design's colors.
	 * @return string The HTML with every picture's SVG written out.
	 */
	private function html( array $el, array $colors = array() ) {
		$design = array(
			'page'     => array(
				'w'    => 800,
				'h'    => 600,
				'safe' => 0,
			),
			'colors'   => $colors,
			'elements' => array( $el ),
		);
		$html   = Render\element_html(
			$el + array(
				'x' => 0,
				'y' => 0,
				'w' => 100,
				'h' => 50,
			),
			$design,
			array(),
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

	public function test_a_rect_with_an_alpha_color_and_an_opacity_has_the_product_and_no_opacity_on_the_picture() {
		$html = $this->html(
			array(
				'type'    => 'rect',
				'fill'    => '#3858E926',
				'opacity' => 0.2,
			)
		);
		$this->assertStringContainsString( 'fill="#3858E9"', $html );
		$this->assertStringContainsString( 'fill-opacity="0.0298"', $html );
		$this->assertStringNotContainsString( 'opacity:0.200', $html );
	}

	public function test_a_color_with_no_alpha_keeps_the_opacity_of_the_whole_picture() {
		$html = $this->html(
			array(
				'type'    => 'rect',
				'fill'    => '#3858e9',
				'opacity' => 0.2,
			)
		);
		$this->assertStringContainsString( 'opacity:0.200', $html );
		$this->assertStringNotContainsString( 'fill-opacity', $html );
	}

	public function test_a_drawing_gives_every_path_its_own_product() {
		$html = $this->html(
			array(
				'type'    => 'svg',
				'vw'      => 24,
				'vh'      => 24,
				'color'   => '$tint',
				'opacity' => 0.2,
				'paths'   => array(
					array(
						'd'    => 'M0 0L1 0L1 1Z',
						'fill' => '#3858E926',
					),
					array(
						'd'    => 'M2 2L3 2L3 3Z',
						'fill' => '#ff0000',
					),
					array( 'd' => 'M4 4L5 4L5 5Z' ),
				),
			),
			array( 'tint' => array( 'light' => '#00000080' ) )
		);
		$this->assertStringContainsString( 'fill-opacity="0.0298"', $html );
		$this->assertStringContainsString( 'fill="#ff0000" fill-opacity="0.2"', $html, 'An opaque color is given its opacity too.' );
		$this->assertStringContainsString( 'fill="#000000" fill-opacity="0.1004"', $html, 'currentColor with an alpha.' );
		$this->assertStringNotContainsString( 'opacity:0.200', $html );
	}

	public function test_a_stroke_and_a_line_do_the_same() {
		$html = $this->html(
			array(
				'type'        => 'ellipse',
				'fill'        => '',
				'stroke'      => '#11223380',
				'strokeWidth' => 2,
				'opacity'     => 0.5,
			)
		);
		$this->assertStringContainsString( 'stroke="#112233" stroke-opacity="0.251"', $html );
		$line = $this->html(
			array(
				'type'        => 'line',
				'x1'          => 0,
				'y1'          => 0,
				'x2'          => 50,
				'y2'          => 0,
				'stroke'      => '#0008',
				'strokeWidth' => 1,
				'opacity'     => 0.5,
			)
		);
		$this->assertStringContainsString( 'stroke="#000000" stroke-opacity="0.2667"', $line );
		$this->assertStringNotContainsString( 'opacity:0.500', $line );
	}

	public function test_a_text_keeps_its_css_opacity() {
		$html = $this->html(
			array(
				'type'    => 'text',
				'color'   => '#11223380',
				'opacity' => 0.5,
				'runs'    => array( array( 'text' => 'Hello' ) ),
			)
		);
		$this->assertStringContainsString( 'Hello', $html );
		$this->assertStringContainsString( 'opacity:0.500', $html );
	}

	public function test_the_pdf_has_the_product_and_not_the_color_alpha_alone() {
		$design             = \EventsCertificate\Designs\base();
		$design['elements'] = array(
			array(
				'id'      => 'r',
				'type'    => 'rect',
				'x'       => 10,
				'y'       => 10,
				'w'       => 200,
				'h'       => 100,
				'fill'    => '#3858E926',
				'opacity' => 0.2,
			),
		);
		$cert               = array(
			'name'        => 'Ana Lima',
			'role'        => 'attendee',
			'code'        => '2611-ABCD-EFGH-JKLM',
			'status'      => 'issued',
			'issued_at'   => '2026-11-27 12:00:00',
			'event_title' => 'WordCamp Teste',
			'event_start' => '2026-10-31 09:00:00',
			'event_end'   => '2026-10-31 17:00:00',
			'hours'       => '8',
			'data_json'   => '{}',
		);
		$pdf                = Render\pdf_many( array( array( $cert, $design, array( 'no_verification' => true ) ) ) );
		preg_match_all( '~/ca ([0-9.]+)~', $pdf, $m );
		$this->assertContains( '0.0298', $m[1], 'The PDF draws the rect at 0.149 × 0.2.' );
		$this->assertNotContains( '0.15', $m[1], 'and not at the alpha of the color alone.' );
	}

	/**
	 * A group's opacity multiplies into each block in it (docs/decisions/0094).
	 *
	 * @param array<string, mixed>             $group    The group's own keys.
	 * @param array<int, array<string, mixed>> $children What is in it.
	 * @return string
	 */
	private function group_html( array $group, array $children ) {
		return $this->html(
			$group + array(
				'type'     => 'group',
				'w'        => 200,
				'h'        => 100,
				'children' => $children,
			)
		);
	}

	public function test_a_group_without_clip_fades_each_block_in_it_by_its_own_opacity_times_the_group() {
		$html = $this->group_html(
			array( 'opacity' => 0.5 ),
			array(
				array(
					'id'      => 'k',
					'type'    => 'rect',
					'fill'    => '#3858e9',
					'x'       => 10,
					'y'       => 10,
					'w'       => 50,
					'h'       => 20,
					'opacity' => 0.4,
				),
			)
		);
		$this->assertStringContainsString( 'opacity:0.500', $html, 'The group\'s own rectangle.' );
		$this->assertStringContainsString( 'opacity:0.200', $html, 'The block: 0.4 times 0.5.' );
		$this->assertStringNotContainsString( 'opacity:0.400', $html );
	}

	public function test_nested_groups_multiply_all_the_way_down() {
		$html = $this->group_html(
			array( 'opacity' => 0.5 ),
			array(
				array(
					'id'       => 'g2',
					'type'     => 'group',
					'x'        => 0,
					'y'        => 0,
					'w'        => 100,
					'h'        => 50,
					'opacity'  => 0.5,
					'children' => array(
						array(
							'id'      => 'k',
							'type'    => 'rect',
							'fill'    => '#3858e9',
							'x'       => 1,
							'y'       => 1,
							'w'       => 10,
							'h'       => 10,
							'opacity' => 0.8,
						),
					),
				),
			)
		);
		$this->assertStringContainsString( 'opacity:0.200', $html, '0.5 × 0.5 × 0.8.' );
	}

	public function test_a_group_that_clips_keeps_its_opacity_off_the_container_and_in_the_blocks() {
		$html = $this->group_html(
			array(
				'opacity' => 0.5,
				'clip'    => true,
			),
			array(
				array(
					'id'      => 'k',
					'type'    => 'rect',
					'fill'    => '#3858e9',
					'x'       => 10,
					'y'       => 10,
					'w'       => 50,
					'h'       => 20,
					'opacity' => 0.4,
				),
			)
		);
		$this->assertSame( 1, preg_match( '~<div style="([^"]*overflow:hidden[^"]*)"~', $html, $m ) );
		$this->assertStringNotContainsString( 'opacity', $m[1], 'The container no longer fades.' );
		$this->assertStringContainsString( 'opacity:0.200', $html );
	}

	public function test_a_drawing_in_a_faded_group_folds_the_product_into_its_colors() {
		$html = $this->group_html(
			array( 'opacity' => 0.2 ),
			array(
				array(
					'id'    => 's',
					'type'  => 'svg',
					'x'     => 0,
					'y'     => 0,
					'w'     => 24,
					'h'     => 24,
					'vw'    => 24,
					'vh'    => 24,
					'paths' => array(
						array(
							'd'    => 'M0 0L1 0L1 1Z',
							'fill' => '#3858E926',
						),
					),
				),
			)
		);
		$this->assertStringContainsString( 'fill-opacity="0.0298"', $html );
	}

	public function test_a_text_in_a_faded_group_has_the_product_as_css_and_a_group_at_one_changes_nothing() {
		$text = array(
			'id'   => 't',
			'type' => 'text',
			'x'    => 0,
			'y'    => 0,
			'w'    => 80,
			'h'    => 20,
			'runs' => array( array( 'text' => 'Hello' ) ),
		);
		$html = $this->group_html( array( 'opacity' => 0.5 ), array( $text ) );
		$this->assertSame( 1, preg_match( '~opacity:0\.500[^"]*"[^>]*>[^<]*Hello~', $html ), 'The text carries 0.5.' );
		$plain = $this->group_html( array(), array( $text ) );
		$this->assertStringNotContainsString( 'opacity:', $plain );
	}
}
