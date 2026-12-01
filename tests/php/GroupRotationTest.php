<?php
/**
 * A group's rotation turns what is in it in the PDF too, with or without clip (docs/decisions/0103).
 *
 * @package EventsCertificate
 */

namespace EventsCertificate\Tests;

use EventsCertificate\Render;

/**
 * Group rotation tests.
 */
class GroupRotationTest extends Test_Case {

	/**
	 * The HTML a group makes.
	 *
	 * @param array<string, mixed>             $group    The group's own keys.
	 * @param array<int, array<string, mixed>> $children What is in it.
	 * @param array<string, mixed>             $values   Values.
	 * @return string
	 */
	private function html( array $group, array $children, array $values = array() ) {
		$el     = $group + array(
			'id'       => 'g',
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

		return Render\element_html(
			$el,
			$design,
			$values,
			array(
				'mode'    => 'light',
				'for_pdf' => true,
			)
		);
	}

	private function rect( $id, $x, $y, $w = 20, $h = 20, array $more = array() ) {
		return $more + array(
			'id'   => $id,
			'type' => 'rect',
			'fill' => '#3858e9',
			'x'    => $x,
			'y'    => $y,
			'w'    => $w,
			'h'    => $h,
		);
	}

	public function test_a_group_without_clip_turns_the_blocks_in_it_around_its_center_and_adds_its_rotation() {
		$html = $this->html( array( 'rotation' => 90 ), array( $this->rect( 'k', 10, 10 ) ) );
		// The group's center is (100, 50); the block's (20, 20) is (-80, -30) from it: turned 90 degrees clockwise it is (30, -80), so (130, -30): a box at 120, -40.
		$this->assertStringContainsString( 'left:120.00pt;top:-40.00pt;width:20.00pt;height:20.00pt;transform:rotate(90deg)', $html );
	}

	public function test_the_rotation_of_a_block_and_of_its_group_add_up() {
		$html = $this->html( array( 'rotation' => 30 ), array( $this->rect( 'k', 90, 40, 20, 20, array( 'rotation' => 15 ) ) ) );
		// A block at the center of the group stays at the center and turns by 45.
		$this->assertStringContainsString( 'left:90.00pt;top:40.00pt;width:20.00pt;height:20.00pt;transform:rotate(45deg)', $html );
	}

	public function test_a_group_in_a_turned_group_adds_the_two_and_what_is_in_it_follows() {
		$inner = array(
			'id'       => 'g2',
			'type'     => 'group',
			'x'        => 0,
			'y'        => 0,
			'w'        => 200,
			'h'        => 100,
			'rotation' => 60,
			'children' => array( $this->rect( 'k', 90, 40 ) ),
		);
		$html  = $this->html( array( 'rotation' => 30 ), array( $inner ) );
		$this->assertStringContainsString( 'transform:rotate(90deg)', $html, '30 + 60.' );
		$this->assertStringNotContainsString( 'rotate(30deg)transform', $html );
	}

	public function test_a_line_in_a_turned_group_has_its_two_ends_turned() {
		$html = $this->html(
			array( 'rotation' => 90 ),
			array(
				array(
					'id'          => 'l',
					'type'        => 'line',
					'x1'          => 0,
					'y1'          => 50,
					'x2'          => 200,
					'y2'          => 50,
					'stroke'      => '#000000',
					'strokeWidth' => 1,
				),
			)
		);
		preg_match_all( '~left:([\-0-9.]+)pt;top:([\-0-9.]+)pt;width:([\-0-9.]+)pt;height:([\-0-9.]+)pt~', $html, $boxes, PREG_SET_ORDER );
		$line = end( $boxes );
		$this->assertLessThan( 10, (float) $line[3], 'The turned line is as wide as its stroke, not 200 pt.' );
		$this->assertGreaterThan( 150, (float) $line[4], 'and as tall as the line was long.' );
	}

	public function test_a_group_that_clips_keeps_turning_its_container_and_the_blocks_are_not_turned_twice() {
		$html = $this->html(
			array(
				'rotation' => 90,
				'clip'     => true,
			),
			array( $this->rect( 'k', 10, 10 ) )
		);
		$this->assertSame( 1, preg_match( '~<div style="[^"]*transform:rotate\(90deg\)[^"]*overflow:hidden~', $html ) );
		$this->assertStringContainsString( 'left:10.00pt;top:10.00pt;width:20.00pt;height:20.00pt', $html, 'in the container, at its own place' );
		$this->assertStringNotContainsString( 'left:120.00pt', $html );
	}

	public function test_a_group_with_no_rotation_changes_nothing() {
		$html = $this->html( array(), array( $this->rect( 'k', 10, 10 ) ) );
		$this->assertStringNotContainsString( 'rotate(', $html );
		$this->assertStringContainsString( 'left:10.00pt;top:10.00pt', $html );
	}

	public function test_a_signature_keeps_standing_upright_in_its_box_and_still_turns_with_its_group() {
		$signature = wp_json_encode(
			array(
				'vw'    => 24,
				'vh'    => 24,
				'paths' => array( array( 'd' => 'M0 0L1 0L1 1Z' ) ),
			)
		);
		$html      = $this->html(
			array( 'rotation' => 30 ),
			array(
				array(
					'id'       => 'sig',
					'type'     => 'signature',
					'x'        => 90,
					'y'        => 40,
					'w'        => 20,
					'h'        => 20,
					'rotation' => 90,
				),
			),
			array( 'signature' => $signature )
		);
		// Its own 90 swaps its box and stands it up as before; the group's 30 turns it: not 120.
		$this->assertStringContainsString( 'transform:rotate(30deg)', $html );
		$this->assertStringNotContainsString( 'rotate(120deg)', $html );
	}

	/**
	 * The SVG pictures the HTML embeds, written out.
	 *
	 * @param string $html HTML.
	 * @return string
	 */
	private function svgs( $html ) {
		preg_match_all( '~data:image/svg\+xml;base64,([A-Za-z0-9+/=]+)~', $html, $m );
		$out = '';
		foreach ( $m[1] as $one ) {
			$out .= (string) base64_decode( $one ); // phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_decode -- Reads the picture the page embeds.
		}

		return $out;
	}
}
