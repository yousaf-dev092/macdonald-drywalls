<?php
/**
 * MacDonald Drywall — form backend settings.
 *
 * 1. Copy this file to config.php (same folder), or better, to a folder ABOVE
 *    public_html named "private/md-config.php" so it can never be served.
 * 2. Fill in the values from cPanel → MySQL Databases.
 * Never commit or share config.php: it contains your database password.
 */
return [
    'db' => [
        'host'    => 'localhost',
        'name'    => 'cpaneluser_macdonald',   // database name
        'user'    => 'cpaneluser_formbot',     // database user: grant only SELECT, INSERT, UPDATE
        'pass'    => 'CHANGE_ME',
        'charset' => 'utf8mb4',
    ],

    // Where new-lead notifications are emailed (comma-separate several addresses).
    'notify_to'   => 'macdonalddrywall@gmail.com',
    // Sender address: must be an address on YOUR domain or many inboxes will reject it.
    'notify_from' => 'website@macdonalddrywall.ca',

    // Requests are only accepted from these origins (your live domain + any staging URL).
    'allowed_origins' => [
        'https://macdonalddrywall.ca',
        'https://www.macdonalddrywall.ca',
    ],

    // Long random string used to hash visitor IPs for rate limiting. Generate one at
    // https://www.random.org/strings/ or with: php -r "echo bin2hex(random_bytes(32));"
    'ip_salt' => 'CHANGE_ME_TO_A_LONG_RANDOM_STRING',

    // Max submissions per visitor within the window (spam/flood protection).
    'rate_limit'        => 5,
    'rate_window_mins'  => 15,

    // Page to send visitors to after submitting when JavaScript is off.
    'thank_you_url' => '/?sent=1#contact',
];
