<?php
// Log Out: ends the session, so the login page no longer sees the user as logged in.
// Called by Log Out in the side menu (frontend/shared/js/menu.js).
require_once __DIR__ . '/../session_boot.php';
session_start();   // not hop_session_start(): logging out must not log the person straight back in
header('Content-Type: application/json');
header('Cache-Control: no-store');

// A saved "Stay logged in" login on this browser ends too
try {
    hop_forget_stay_token(hop_pdo());
} catch (Throwable $e) {
    error_log('[HopApp logout] ' . $e->getMessage());
}

$_SESSION = [];

// Also remove the session cookie from the browser
if (ini_get('session.use_cookies')) {
    $p = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
}

session_destroy();
echo json_encode(['success' => true]);
