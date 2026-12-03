<?php
// The Stay logged in option, for Settings (frontend/setting/stay-logged-in.js).
//   GET                              -> { logged_in: true, stay_logged_in: true|false }
//   POST { "stay_logged_in": bool }  -> { success: true, stay_logged_in: bool }
// Turning it on gives this browser a 30 day login. Turning it off ends the saved login on every device.
require_once __DIR__ . '/../session_boot.php';
hop_session_start();
header('Content-Type: application/json');
header('Cache-Control: no-store');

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
        $query = $pdo->prepare('SELECT stay_logged_in FROM settings WHERE user_id = ?');
        $query->execute([$userId]);
        $value = $query->fetchColumn();
        respond(['logged_in' => true, 'stay_logged_in' => $value !== false && (int) $value === 1]);
    }

    if (stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
        respond(['error' => 'Content-Type must be application/json'], 415);
    }
    $input = json_decode(file_get_contents('php://input'), true);
    if (!is_array($input) || !array_key_exists('stay_logged_in', $input) || !is_bool($input['stay_logged_in'])) {
        respond(['error' => 'Choose on or off.'], 422);
    }
    $stay = $input['stay_logged_in'];

    $save = $pdo->prepare(
        'INSERT INTO settings (user_id, stay_logged_in) VALUES (?, ?)
         ON DUPLICATE KEY UPDATE stay_logged_in = VALUES(stay_logged_in)'
    );
    $save->execute([$userId, $stay ? 1 : 0]);

    if ($stay) {
        hop_issue_stay_token($pdo, $userId);
    } else {
        hop_forget_all_stay_tokens($pdo, $userId);
    }
    respond(['success' => true, 'stay_logged_in' => $stay]);
} catch (PDOException $e) {
    error_log('[HopApp stay logged in] ' . $e->getMessage());
    respond(['error' => "Couldn't save that. Please try again in a moment."], 500);
}
