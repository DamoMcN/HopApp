<?php
// The Light / Dark / Match device choice, for Settings > Customise app (frontend/setting/customise.js).
//   GET                          -> { logged_in: true, theme: "light" | "dark" | "system" }
//   POST { "theme": "dark" }     -> { success: true, theme: "dark" }   (422 for anything else)
// Kept in the existing `settings` table (the theme column), so it follows the person to any device.
require_once __DIR__ . '/../session_boot.php';
hop_session_start();
header('Content-Type: application/json');
header('Cache-Control: no-store');

const THEMES = ['light', 'dark', 'system'];

function respond(array $data, int $status = 200): void {
    http_response_code($status);
    echo json_encode($data);
    exit;
}

if (!isset($_SESSION['email'])) {
    respond(['logged_in' => false], 401);
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if (!in_array($method, ['GET', 'POST'], true)) {
    respond(['error' => 'Invalid request method'], 405);
}

require_once __DIR__ . '/../db_connect.php';
try {
    $pdo = hop_pdo();
    $userQuery = $pdo->prepare('SELECT user_id FROM users WHERE email = ?');
    $userQuery->execute([$_SESSION['email']]);
    $userId = $userQuery->fetchColumn();
    if ($userId === false) {
        session_destroy();
        respond(['logged_in' => false], 401);
    }
    $userId = (int) $userId;

    if ($method === 'GET') {
        $query = $pdo->prepare('SELECT theme FROM settings WHERE user_id = ?');
        $query->execute([$userId]);
        $value = $query->fetchColumn();
        respond(['logged_in' => true, 'theme' => in_array($value, THEMES, true) ? $value : 'system']);
    }

    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
        respond(['error' => 'Content-Type must be application/json'], 415);
    }
    $input = json_decode(file_get_contents('php://input'), true);
    $theme = is_array($input) && isset($input['theme']) && is_string($input['theme']) ? $input['theme'] : '';
    if (!in_array($theme, THEMES, true)) {
        respond(['error' => 'Choose light, dark or match device.'], 422);
    }

    $save = $pdo->prepare(
        'INSERT INTO settings (user_id, theme) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE theme = VALUES(theme)'
    );
    $save->execute([$userId, $theme]);
    respond(['success' => true, 'theme' => $theme]);
} catch (PDOException $e) {
    error_log('[HopApp theme] ' . $e->getMessage());
    respond(['error' => "Couldn't save that. Please try again in a moment."], 500);
}
