<?php
// Logs a user in from the login form (POST user_email, user_password and, if ticked, stay_logged_in) and starts their session.
// Replies { success, message, code }.
session_start();
header('Content-Type: application/json');

require_once __DIR__ . '/../db_connect.php';   // database settings live in one place
require_once __DIR__ . '/../session_boot.php';   // hop_set_session() and Stay logged in

// $code lets the front end pick a friendly message (for example 'bad_credentials')
function respond($success, $message = '', $code = null) {
    echo json_encode(['success' => $success, 'message' => $message, 'code' => $code]);
    exit;
}

// Technical details go to the PHP error log, never to the person using the app
function server_error($detail) {
    error_log('[HopApp login] ' . $detail);
    respond(false, 'Something went wrong on our side. Please try again in a moment.', 'server_error');
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    respond(false, 'Invalid request.', 'bad_request');
}

try {
    $pdo = hop_pdo();
} catch (PDOException $e) {
    server_error('Database connection failed: ' . $e->getMessage());
}

$email    = trim($_POST['user_email'] ?? '');
$password = $_POST['user_password'] ?? '';

if ($email === '' || $password === '') {
    respond(false, 'Please enter your email and password.');
}

try {
    $stmt = $pdo->prepare('SELECT * FROM users WHERE email = ?');
    $stmt->execute([$email]);
    $foundUser = $stmt->fetch();
} catch (PDOException $e) {
    server_error('Lookup failed: ' . $e->getMessage());
}

// Same message for "no such email" and "wrong password" so attackers can't tell which
if (!$foundUser || !password_verify($password, $foundUser['password_hash'])) {
    respond(false, 'Incorrect email or password.', 'bad_credentials');
}

// Remember who is logged in, for card.html and other pages later
session_regenerate_id(true);
hop_set_session($foundUser);

// Stay logged in: keep this browser logged in for 30 days when the "Keep me logged in" box was ticked.
// Ticking it also turns the option on for the account, so Settings shows it as on.
// Leaving it unticked means this browser forgets the login when the session ends (other devices are not affected).
try {
    $userId = (int) $foundUser['user_id'];
    if (isset($_POST['stay_logged_in'])) {
        $pdo->prepare('INSERT INTO settings (user_id, stay_logged_in) VALUES (?, 1) ON DUPLICATE KEY UPDATE stay_logged_in = 1')
            ->execute([$userId]);
        hop_issue_stay_token($pdo, $userId);
    } else {
        hop_forget_stay_token($pdo);   // an older saved login on this browser ends too
    }
} catch (Throwable $e) {
    error_log('[HopApp login] Stay logged in: ' . $e->getMessage());   // logging in still works without it
}

respond(true, 'Logged in.');
