<?php
/**
 * MacDonald Drywall — estimate form endpoint.
 *
 * Receives the website's estimate form (multipart POST), validates it again on the
 * server, filters spam, stores it in MySQL (table `estimate_requests`, see
 * database/schema.sql) and emails a notification.
 *
 * Responses:
 *   - fetch() with "Accept: application/json"  → JSON  { ok: true } or { errors: [{ field, message }] }
 *   - plain HTML form post (JavaScript off)     → redirect to the thank-you URL, or a short error page
 *
 * Requires PHP 7.4+ with PDO MySQL (standard on cPanel hosting).
 */
declare(strict_types=1);

header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

$wantsJson = stripos($_SERVER['HTTP_ACCEPT'] ?? '', 'application/json') !== false;

/* ---- Config: prefer a copy kept above the web root ------------------------------ */
$config = null;
foreach ([dirname(__DIR__, 2) . '/private/md-config.php', __DIR__ . '/config.php'] as $path) {
    if (is_readable($path)) { $config = require $path; break; }
}
if (!is_array($config)) {
    error_log('[md-form] config.php not found — copy api/config.sample.php to api/config.php');
    respond(500, ['errors' => [['message' => 'The form is not configured yet.']]]);
}

/* ---- Helpers ------------------------------------------------------------------------ */
function respond(int $code, array $body): void
{
    global $wantsJson, $config;
    http_response_code($code);
    if ($wantsJson) {
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }
    if (!empty($body['ok'])) {
        header('Location: ' . (is_array($config) ? ($config['thank_you_url'] ?? '/') : '/'), true, 303);
        exit;
    }
    header('Content-Type: text/html; charset=utf-8');
    $items = '';
    foreach ($body['errors'] ?? [] as $e) {
        $items .= '<li>' . htmlspecialchars((string) ($e['message'] ?? 'Error'), ENT_QUOTES, 'UTF-8') . '</li>';
    }
    echo '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        . '<title>Please check your request</title><body style="font-family:system-ui;max-width:36rem;margin:3rem auto;padding:0 1rem">'
        . '<h1>Please check your request</h1><ul>' . $items . '</ul>'
        . '<p><a href="javascript:history.back()">Go back and fix it</a> or call (705) 896-7446.</p></body>';
    exit;
}

function textLen(string $s): int
{
    return function_exists('mb_strlen') ? mb_strlen($s, 'UTF-8') : strlen($s);
}

/** Trimmed single-line value with control characters removed. */
function cleanLine(string $key): string
{
    $v = isset($_POST[$key]) && is_string($_POST[$key]) ? $_POST[$key] : '';
    return trim((string) preg_replace('/[\x00-\x1F\x7F]+/u', ' ', $v));
}

/** Trimmed multi-line value (keeps newlines, drops other control characters). */
function cleanText(string $key): string
{
    $v = isset($_POST[$key]) && is_string($_POST[$key]) ? $_POST[$key] : '';
    $v = str_replace(["\r\n", "\r"], "\n", $v);
    return trim((string) preg_replace('/[\x00-\x09\x0B-\x1F\x7F]+/u', ' ', $v));
}

/* ---- Request checks ------------------------------------------------------------------ */
if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    respond(405, ['errors' => [['message' => 'Method not allowed.']]]);
}

// Only accept submissions from the site itself (or origins listed in config).
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $scheme = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ? 'https' : 'http';
    $self = $scheme . '://' . ($_SERVER['HTTP_HOST'] ?? '');
    $allowed = array_merge([$self], (array) ($config['allowed_origins'] ?? []));
    if (!in_array($origin, $allowed, true)) {
        respond(403, ['errors' => [['message' => 'Submission rejected.']]]);
    }
}

// Spam traps: hidden honeypot fields and "filled in faster than a human could".
// A hit is NOT thrown away: browser autofill can fill hidden fields for real people,
// so the request is still saved, marked status = 'spam', and no email is sent.
// Review those rows in phpMyAdmin and change the status if one is a real customer.
$elapsed = (int) ($_POST['_elapsed'] ?? 0);
$suspect = cleanLine('_gotcha') !== '' || cleanLine('bot-field') !== ''
    || ($elapsed > 0 && $elapsed < 2500);

/* ---- Validation (mirrors the browser-side rules) -------------------------------------- */
$data = [
    'name'         => cleanLine('name'),
    'phone'        => cleanLine('phone'),
    'email'        => cleanLine('email'),
    'location'     => cleanLine('location'),
    'project_type' => cleanLine('project_type'),
    'message'      => cleanText('message'),
];

$errors = [];
$need = static function (string $field, string $label) use (&$errors, $data): bool {
    if ($data[$field] === '') { $errors[] = ['field' => $field, 'message' => $label . ' is required.']; return false; }
    return true;
};

if ($need('name', 'Your name') && (textLen($data['name']) < 2 || textLen($data['name']) > 100)) {
    $errors[] = ['field' => 'name', 'message' => 'Please enter your full name (2–100 characters).'];
}
if ($need('phone', 'Phone')) {
    $digits = preg_replace('/\D/', '', $data['phone']);
    if (!preg_match('/^[0-9+().\s-]{10,20}$/', $data['phone']) || strlen((string) $digits) < 10) {
        $errors[] = ['field' => 'phone', 'message' => 'Please enter a valid phone number.'];
    }
}
if ($need('email', 'Email') && (textLen($data['email']) > 190 || !filter_var($data['email'], FILTER_VALIDATE_EMAIL))) {
    $errors[] = ['field' => 'email', 'message' => 'Please enter a valid email address.'];
}
if ($need('location', 'Project location') && textLen($data['location']) > 120) {
    $errors[] = ['field' => 'location', 'message' => 'Location is too long.'];
}
if ($need('project_type', 'Project type') && textLen($data['project_type']) > 120) {
    $errors[] = ['field' => 'project_type', 'message' => 'Please choose a project type.'];
}
if ($need('message', 'A short description') && (textLen($data['message']) < 10 || textLen($data['message']) > 2000)) {
    $errors[] = ['field' => 'message', 'message' => 'Please describe the project in 10–2000 characters.'];
}
if ($errors) {
    respond(422, ['errors' => $errors]);
}

/* ---- Save -------------------------------------------------------------------------------- */
$db = $config['db'] ?? [];
$ipHash = hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|' . (string) ($config['ip_salt'] ?? ''));
$userAgent = substr((string) ($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 255);

try {
    $pdo = new PDO(
        sprintf('mysql:host=%s;dbname=%s;charset=%s', $db['host'] ?? 'localhost', $db['name'] ?? '', $db['charset'] ?? 'utf8mb4'),
        (string) ($db['user'] ?? ''),
        (string) ($db['pass'] ?? ''),
        [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false]
    );

    // Rate limit per visitor (hashed IP) to stop floods.
    $limit  = max(1, (int) ($config['rate_limit'] ?? 5));
    $window = max(1, (int) ($config['rate_window_mins'] ?? 15));
    $stmt = $pdo->prepare('SELECT COUNT(*) FROM estimate_requests WHERE ip_hash = ? AND created_at > DATE_SUB(NOW(), INTERVAL ? MINUTE)');
    $stmt->execute([$ipHash, $window]);
    if ((int) $stmt->fetchColumn() >= $limit) {
        respond(429, ['errors' => [['message' => 'Too many requests — please call us at (705) 896-7446 instead.']]]);
    }

    $stmt = $pdo->prepare(
        'INSERT INTO estimate_requests (name, phone, email, location, project_type, message, status, ip_hash, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $data['name'], $data['phone'], $data['email'], $data['location'],
        $data['project_type'], $data['message'], $suspect ? 'spam' : 'new', $ipHash, $userAgent,
    ]);
    $id = (int) $pdo->lastInsertId();
} catch (Throwable $e) {
    error_log('[md-form] database error: ' . $e->getMessage());
    respond(500, ['errors' => [['message' => 'We could not save your request right now. Please call (705) 896-7446.']]]);
}

/* ---- Email notification (the lead is already saved even if this fails) ------------------- */
$to   = trim((string) ($config['notify_to'] ?? ''));
$from = trim((string) ($config['notify_from'] ?? ''));
if (!$suspect && $to !== '' && $from !== '' && function_exists('mail')) {
    $noBreaks = static fn (string $s): string => str_replace(["\r", "\n"], '', $s);
    $subject  = 'New estimate request #' . $id . ' — ' . $data['project_type'];
    $body = "New estimate request from the website\n\n"
        . 'Name:         ' . $data['name'] . "\n"
        . 'Phone:        ' . $data['phone'] . "\n"
        . 'Email:        ' . $data['email'] . "\n"
        . 'Location:     ' . $data['location'] . "\n"
        . 'Project type: ' . $data['project_type'] . "\n\n"
        . "Message:\n" . $data['message'] . "\n\n"
        . '— Saved as request #' . $id . " in phpMyAdmin (table estimate_requests).\n"
        . "Reply to this email to answer the customer directly.\n";
    $headers = implode("\r\n", [
        'From: MacDonald Drywall Website <' . $noBreaks($from) . '>',
        'Reply-To: ' . $noBreaks($data['email']),
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset=UTF-8',
        'Content-Transfer-Encoding: 8bit',
    ]);
    $sent = @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers, '-f' . $noBreaks($from));
    if ($sent) {
        try {
            $pdo->prepare('UPDATE estimate_requests SET notified = 1 WHERE id = ?')->execute([$id]);
        } catch (Throwable $e) {
            error_log('[md-form] could not flag notification: ' . $e->getMessage());
        }
    } else {
        error_log('[md-form] mail() failed for request #' . $id);
    }
}

respond(200, ['ok' => true]);
