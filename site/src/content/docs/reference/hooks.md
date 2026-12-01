---
title: "Hooks"
description: "Filters and actions to change what the plugin does."
---

The plugin's hooks are prefixed with `evcert_`. The ones you are most likely to use:

| Hook | Kind | What it does |
|---|---|---|
| `evcert_verification_enabled` | filter | Turns verification on or off in code. |
| `evcert_certificates_title_actions` | action | Add a link next to the title of the Certificates screen. |
| `evcert_events_title_actions` | action | The same for the Events screen. |
| `evcert_templates_title_actions` | action | The same for the Templates screen. |
| `evcert_settings_group` | filter | The settings group of the settings form (to host the settings in another screen). |
| `evcert_signature_chooser` | filter | `media` (default) or `react`: which dialog chooses the signature. |
| `evcert_editor_preview_fields` | filter | The rows of the editor's **Preview data** (`key => [ 'label' => …, 'title' => … ]`; it gets the template's ID). |
| `evcert_editor_grid` | filter | Whether the template editor offers **Grid** as a layout (the variation picker, the Options menu). Off by default; the option `evcert_editor_grid` is the flag the filter starts from. A design that already has a grid keeps working and showing. |
| `evcert_bundle_max_bytes` | filter | The largest file the import reads (default: 20 MB or the upload limit). |

The Preview data of the template editor shows what a template is filled with: Participant, Event, Location and Workload, and, in the Quick generator's template, Participant, Event, Signer and Signer role (all the Quick generator fills). Role and Details are left out (the sample values still exist: texts and the back of the certificate use them). The filter gets the template's ID as its second argument. To bring them back:

```php
add_filter( 'evcert_editor_preview_fields', function ( $fields, $template_id ) {
	$fields['role']    = array( 'label' => __( 'Role', 'my-plugin' ) );
	$fields['details'] = array( 'label' => __( 'Details', 'my-plugin' ) );
	return $fields;
}, 10, 2 );
```

A field's `title` is the label of its popover when it should say more than the row (Workload / Workload (hours)).

The option `evcert_signature_chooser` does the same as its filter and is not shown in Settings: it is a switch for development.
