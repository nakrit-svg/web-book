<?php
// ฟังก์ชันช่วยเหลือสำหรับ PHP Backend API (รองรับ PHP 7.3+)

function startAppSession() {
    if (session_status() === PHP_SESSION_NONE) {
        ini_set('session.cookie_httponly', '1');
        ini_set('session.cookie_samesite', 'Lax');
        session_start();
    }
}

function jsonResponse($payload, $statusCode = 200) {
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code($statusCode);
    }
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

function requireMethod($method) {
    if ($_SERVER['REQUEST_METHOD'] !== strtoupper($method)) {
        jsonResponse(array(
            'success' => false,
            'message' => 'Method Not Allowed'
        ), 405);
    }
}

function getRequestData() {
    $contentType = isset($_SERVER['CONTENT_TYPE']) ? $_SERVER['CONTENT_TYPE'] : '';
    if (stripos($contentType, 'application/json') !== false) {
        $raw = file_get_contents('php://input');
        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : array();
    }
    return $_POST;
}

function requireLogin() {
    startAppSession();
    if (!isset($_SESSION['user']) || empty($_SESSION['user']['user_id'])) {
        jsonResponse(array(
            'success' => false,
            'message' => 'กรุณาเข้าสู่ระบบก่อนใช้งาน'
        ), 401);
    }
    return $_SESSION['user'];
}

function requireAdmin() {
    $user = requireLogin();
    if (!isset($user['role']) || $user['role'] !== 'admin') {
        jsonResponse(array(
            'success' => false,
            'message' => 'ไม่มีสิทธิ์เข้าถึง (สำหรับผู้ดูแลระบบเท่านั้น)'
        ), 403);
    }
    return $user;
}

function syncOverdueLoans($conn) {
    $stmt = $conn->prepare("
        UPDATE borrow_records
        SET status = 'overdue'
        WHERE status = 'borrowed'
          AND return_date IS NULL
          AND due_date < CURDATE()
    ");
    $stmt->execute();
}
