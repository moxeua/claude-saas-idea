<?php
/* Plugin Name: Forms lab. Puts the website tag on every page and pretends that mail is delivered. */
add_filter('pre_wp_mail', '__return_true');
add_action('wp_head', function () { echo '<script async src="http://localhost:8099/stub.js" data-site="lab"></script>'; });
