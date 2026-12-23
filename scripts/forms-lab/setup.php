<?php
// Runs inside WordPress (wp eval-file): one page per form plugin, each with that plugin's own form on it.
$shortcodes = [];

$cf7 = get_posts(['post_type' => 'wpcf7_contact_form', 'numberposts' => 1]);
$shortcodes['contact-form-7'] = '[contact-form-7 id="' . $cf7[0]->ID . '"]';

$fields = [
    1 => ['id' => '1', 'type' => 'name', 'label' => 'Name', 'format' => 'simple', 'required' => '1'],
    2 => ['id' => '2', 'type' => 'email', 'label' => 'Email', 'required' => '1'],
    3 => ['id' => '3', 'type' => 'textarea', 'label' => 'Message'],
];
$id = wp_insert_post(['post_type' => 'wpforms', 'post_status' => 'publish', 'post_title' => 'Contact']);
wp_update_post(['ID' => $id, 'post_content' => wp_slash(wp_json_encode([
    'id' => (string) $id, 'field_id' => 4, 'fields' => $fields,
    'settings' => ['form_title' => 'Contact', 'submit_text' => 'Send', 'ajax_submit' => '1', 'notification_enable' => '0',
        'confirmations' => ['1' => ['type' => 'message', 'message' => '<p>Thanks for contacting us!</p>', 'message_scroll' => '1']]],
]))]);
$shortcodes['wpforms-lite'] = "[wpforms id=\"$id\"]";

global $wpdb;
$fluent = $wpdb->get_var("SELECT id FROM {$wpdb->prefix}fluentform_forms ORDER BY id LIMIT 1");
$shortcodes['fluentform'] = "[fluentform id=\"$fluent\"]";

$form = Forminator_API::add_form('Contact', [
    ['wrapper_id' => 'wrapper-1', 'fields' => [['element_id' => 'name-1', 'type' => 'name', 'cols' => '12', 'required' => 'true', 'field_label' => 'Name']]],
    ['wrapper_id' => 'wrapper-2', 'fields' => [['element_id' => 'email-1', 'type' => 'email', 'cols' => '12', 'required' => 'true', 'field_label' => 'Email']]],
], ['formName' => 'Contact', 'thankyou' => 'true', 'thankyou-message' => 'Thank you for contacting us', 'submission-behaviour' => 'behaviour-thankyou', 'enable-ajax' => 'true', 'validation' => 'on_submit', 'form-type' => 'default',
    'submitData' => ['custom-submit-text' => 'Send']]);
if (is_wp_error($form)) WP_CLI::warning('Forminator: ' . $form->get_error_message());
else $shortcodes['forminator'] = "[forminator_form id=\"$form\"]";

$shortcodes['ninja-forms'] = '[ninja_form id="1"]';

// Formidable makes its tables on the first visit to the admin pages.
FrmAppController::install();
$frm = FrmForm::create(['name' => 'Contact', 'form_key' => 'lab', 'description' => '', 'status' => 'published', 'options' => ['success_msg' => 'Your message was sent', 'ajax_submit' => 0, 'show_title' => 0]]);
foreach ([['Name', 'text'], ['Email', 'email'], ['Message', 'textarea']] as $i => [$name, $type])
    FrmField::create(array_merge(FrmFieldsHelper::setup_new_vars($type, $frm), ['name' => $name, 'field_order' => $i, 'required' => $type === 'email']));
$shortcodes['formidable'] = "[formidable id=\"$frm\"]";

foreach ($shortcodes as $slug => $code)
    wp_insert_post(['post_type' => 'page', 'post_status' => 'publish', 'post_name' => "form-$slug", 'post_title' => $slug, 'post_content' => "<!-- wp:shortcode -->$code<!-- /wp:shortcode -->"]);
WP_CLI::success(implode(' ', array_keys($shortcodes)));
