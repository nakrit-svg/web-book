<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireMethod('POST');
$data = getRequestData();

$fullname = trim($data['fullname'] ?? '');
$username = trim($data['username'] ?? '');
$email = trim($data['email'] ?? '');
$phone = trim($data['phone'] ?? '');
$password = $data['password'] ?? '';
$confirmPassword = $data['confirm_password'] ?? '';

if ($fullname === '' || $username === '' || $email === '' || $phone === '' || $password === '') {
    jsonResponse([
        'success' => false,
        'message' => 'กรุณากรอกข้อมูลให้ครบถ้วนทุกช่อง'
    ], 400);
}

if (mb_strlen($username) < 4) {
    jsonResponse([
        'success' => false,
        'message' => 'ชื่อผู้ใช้งานต้องมีอย่างน้อย 4 ตัวอักษร'
    ], 400);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    jsonResponse([
        'success' => false,
        'message' => 'รูปแบบอีเมลไม่ถูกต้อง'
    ], 400);
}

if (!preg_match('/^[0-9]{9,10}$/', $phone)) {
    jsonResponse([
        'success' => false,
        'message' => 'เบอร์โทรศัพท์ต้องเป็นตัวเลข 9-10 หลัก'
    ], 400);
}

if (strlen($password) < 8) {
    jsonResponse([
        'success' => false,
        'message' => 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร'
    ], 400);
}

if ($confirmPassword !== '' && $password !== $confirmPassword) {
    jsonResponse([
        'success' => false,
        'message' => 'รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน'
    ], 400);
}

try {
    $check = $conn->prepare('SELECT user_id, username, email FROM users WHERE username = ? OR email = ? LIMIT 1');
    $check->execute([$username, $email]);
    $existing = $check->fetch();

    if ($existing) {
        $msg = ($existing['username'] === $username)
            ? 'ชื่อผู้ใช้งานนี้ถูกใช้งานแล้ว'
            : 'อีเมลนี้ถูกใช้งานแล้ว';
        jsonResponse([
            'success' => false,
            'message' => $msg
        ], 409);
    }

    $hash = password_hash($password, PASSWORD_BCRYPT);
    $insert = $conn->prepare('
        INSERT INTO users (fullname, username, email, phone, password, role)
        VALUES (?, ?, ?, ?, ?, "member")
    ');
    $insert->execute([$fullname, $username, $email, $phone, $hash]);

    jsonResponse([
        'success' => true,
        'message' => 'สมัครสมาชิกสำเร็จ สามารถเข้าสู่ระบบได้ทันที',
        'user_id' => (int)$conn->lastInsertId()
    ], 201);
} catch (PDOException $e) {
    error_log('Register Error: ' . $e->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'เกิดข้อผิดพลาดในการสมัครสมาชิก'
    ], 500);
}
