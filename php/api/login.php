<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireMethod('POST');
startAppSession();

$data = getRequestData();
$identifier = trim($data['username'] ?? '');
$password = $data['password'] ?? '';
$expectedRole = trim($data['role'] ?? '');

if ($identifier === '' || $password === '') {
    jsonResponse([
        'success' => false,
        'message' => 'กรุณากรอกชื่อผู้ใช้งาน/อีเมล และรหัสผ่าน'
    ], 400);
}

try {
    $stmt = $conn->prepare('
        SELECT user_id, fullname, username, email, phone, password, role
        FROM users
        WHERE username = ? OR email = ?
        LIMIT 1
    ');
    $stmt->execute([$identifier, $identifier]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user['password'])) {
        jsonResponse([
            'success' => false,
            'message' => 'ชื่อผู้ใช้งานหรือรหัสผ่านไม่ถูกต้อง'
        ], 401);
    }

    if ($expectedRole !== '' && $user['role'] !== $expectedRole) {
        $msg = ($expectedRole === 'admin')
            ? 'บัญชีนี้ไม่ใช่บัญชีผู้ดูแลระบบ'
            : 'กรุณาเข้าสู่ระบบในโหมดผู้ดูแลระบบ';
        jsonResponse([
            'success' => false,
            'message' => $msg
        ], 403);
    }

    session_regenerate_id(true);
    $_SESSION['user'] = [
        'user_id' => (int)$user['user_id'],
        'fullname' => $user['fullname'],
        'username' => $user['username'],
        'email' => $user['email'],
        'phone' => $user['phone'],
        'role' => $user['role']
    ];

    $redirect = ($user['role'] === 'admin') ? 'admin.html' : 'member.html';

    jsonResponse([
        'success' => true,
        'message' => 'เข้าสู่ระบบสำเร็จ',
        'user' => $_SESSION['user'],
        'redirect' => $redirect
    ]);
} catch (PDOException $e) {
    error_log('Login Error: ' . $e->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'เกิดข้อผิดพลาดในการเข้าสู่ระบบ'
    ], 500);
}
