<?php
// Log Out: ends the session, so the login page no longer sees the user as logged in.
// Called by Log Out in the side menu (frontend/shared/js/menu.js).
session_start();
header('Content-Type: application/json');
header('Cache-Control: no-store');

$_SESSION = [];

// Also remove the session cookie from the browser
if (ini_get('session.use_cookies')) {
    $p = session_get_cookie_params();
    setcookie(session_name(), '', time() - 42000, $p['path'], $p['domain'], $p['secure'], $p['httponly']);
}

session_destroy();
echo json_encode(['success' => true]);
