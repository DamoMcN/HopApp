<?php
// Starts the PHP session for every endpoint in backend/auth/, and looks after "Stay logged in".
//
// Someone who turns on Stay logged in (at sign-up or in Settings) gets a second cookie, hop_stay,
// that lasts 30 days. If the PHP session has gone (browser closed, session cleared by the host),
// the cookie logs them back in. Only a hash of its secret is kept in the login_tokens table, so a
// copy of the database can't be used to log in. Logging out or turning Stay logged in off deletes it.
//
// Endpoints call hop_session_start() where they used to call session_start().

require_once __DIR__ . '/db_connect.php';

const HOP_STAY_COOKIE = 'hop_stay';
const HOP_STAY_DAYS = 30;

function hop_cookie_options(int $expires): array {
    return [
        'expires'  => $expires,
        'path'     => '/',
        'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
        'httponly' => true,
        'samesite' => 'Lax',
    ];
}

// What the rest of the app reads from the session (see login.php)
function hop_set_session(array $user): void {
    $_SESSION['email']       = $user['email'];
    $_SESSION['f_name']      = $user['f_name'];
    $_SESSION['card_type']   = $user['card_type'];
    $_SESSION['card_number'] = $user['card_number'];
}

function hop_session_start(): void {
    if (session_status() === PHP_SESSION_ACTIVE) return;
    session_start();
    if (!isset($_SESSION['email'])) hop_restore_from_cookie();
}

// "selector:validator" from the cookie, or null when it is missing or not the right shape
function hop_stay_cookie_parts(): ?array {
    $raw = $_COOKIE[HOP_STAY_COOKIE] ?? '';
    if (!is_string($raw) || !preg_match('/^([a-f0-9]{24}):([a-f0-9]{64})$/', $raw, $m)) return null;
    return [$m[1], $m[2]];
}

function hop_restore_from_cookie(): void {
    $parts = hop_stay_cookie_parts();
    if (!$parts) return;
    try {
        $pdo = hop_pdo();
        $query = $pdo->prepare(
            'SELECT t.token_hash, u.email, u.f_name, u.card_type, u.card_number
             FROM login_tokens t JOIN users u ON u.user_id = t.user_id
             WHERE t.selector = ? AND t.expires_at > NOW()'
        );
        $query->execute([$parts[0]]);
        $row = $query->fetch();
        if (!$row || !hash_equals($row['token_hash'], hash('sha256', $parts[1]))) return;
        session_regenerate_id(true);
        hop_set_session($row);
    } catch (Throwable $e) {
        // No table yet, or the database is down: carry on as logged out
        error_log('[HopApp stay logged in] ' . $e->getMessage());
    }
}

// Gives this browser a 30 day login. Replaces the token it had before, and clears out old ones.
function hop_issue_stay_token(PDO $pdo, int $userId): void {
    hop_forget_stay_token($pdo);
    $pdo->exec('DELETE FROM login_tokens WHERE expires_at < NOW()');

    $selector  = bin2hex(random_bytes(12));
    $validator = bin2hex(random_bytes(32));
    $pdo->prepare(
        'INSERT INTO login_tokens (user_id, selector, token_hash, expires_at)
         VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ' . HOP_STAY_DAYS . ' DAY))'
    )->execute([$userId, $selector, hash('sha256', $validator)]);

    setcookie(HOP_STAY_COOKIE, $selector . ':' . $validator, hop_cookie_options(time() + HOP_STAY_DAYS * 86400));
}

// Removes this browser's token and cookie
function hop_forget_stay_token(PDO $pdo): void {
    $parts = hop_stay_cookie_parts();
    if ($parts) {
        $pdo->prepare('DELETE FROM login_tokens WHERE selector = ?')->execute([$parts[0]]);
    }
    if (isset($_COOKIE[HOP_STAY_COOKIE])) {
        setcookie(HOP_STAY_COOKIE, '', hop_cookie_options(time() - 42000));
    }
}

// Removes every token the person has, on every device
function hop_forget_all_stay_tokens(PDO $pdo, int $userId): void {
    $pdo->prepare('DELETE FROM login_tokens WHERE user_id = ?')->execute([$userId]);
    if (isset($_COOKIE[HOP_STAY_COOKIE])) {
        setcookie(HOP_STAY_COOKIE, '', hop_cookie_options(time() - 42000));
    }
}
