<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

$sessionUser = requireLogin();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    try {
        syncOverdueLoans($conn);

        $stmt = $conn->prepare('
            SELECT user_id, fullname, username, email, phone, role, created_at
            FROM users
            WHERE user_id = ?
            LIMIT 1
        ');
        $stmt->execute([$sessionUser['user_id']]);
        $profile = $stmt->fetch();

        if (!$profile) {
            jsonResponse([
                'success' => false,
                'message' => 'ไม่พบข้อมูลผู้ใช้งาน'
            ], 404);
        }

        $statsStmt = $conn->prepare('
            SELECT
                COUNT(*) AS total_loans,
                SUM(CASE WHEN status IN ("borrowed", "overdue") THEN 1 ELSE 0 END) AS active_count,
                SUM(CASE WHEN status = "returned" THEN 1 ELSE 0 END) AS returned_count,
                SUM(CASE WHEN status = "overdue" THEN 1 ELSE 0 END) AS overdue_count
            FROM borrow_records
            WHERE user_id = ?
        ');
        $statsStmt->execute([$sessionUser['user_id']]);
        $stats = $statsStmt->fetch();

        jsonResponse([
            'success' => true,
            'profile' => [
                'user_id' => (int)$profile['user_id'],
                'fullname' => $profile['fullname'],
                'username' => $profile['username'],
                'email' => $profile['email'],
                'phone' => $profile['phone'],
                'role' => $profile['role'],
                'created_at' => $profile['created_at']
            ],
            'stats' => [
                'total_loans' => (int)($stats['total_loans'] ?? 0),
                'active_count' => (int)($stats['active_count'] ?? 0),
                'returned_count' => (int)($stats['returned_count'] ?? 0),
                'overdue_count' => (int)($stats['overdue_count'] ?? 0)
            ]
        ]);
    } catch (PDOException $e) {
        error_log('Profile GET Error: ' . $e->getMessage());
        jsonResponse([
            'success' => false,
            'message' => 'ไม่สามารถโหลดข้อมูลโปรไฟล์ได้'
        ], 500);
    }
}

if ($method === 'POST') {
    $data = getRequestData();
    $action = trim($data['action'] ?? 'update_profile');

    if ($action === 'change_password') {
        $currentPassword = $data['current_password'] ?? '';
        $newPassword = $data['new_password'] ?? '';
        $confirmPassword = $data['confirm_password'] ?? '';

        if ($currentPassword === '' || $newPassword === '' || $confirmPassword === '') {
            jsonResponse([
                'success' => false,
                'message' => 'กรุณากรอกข้อมูลรหัสผ่านให้ครบทุกช่อง'
            ], 400);
        }

        if (strlen($newPassword) < 8) {
            jsonResponse([
                'success' => false,
                'message' => 'รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร'
            ], 400);
        }

        if ($newPassword !== $confirmPassword) {
            jsonResponse([
                'success' => false,
                'message' => 'รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน'
            ], 400);
        }

        try {
            $stmt = $conn->prepare('SELECT password FROM users WHERE user_id = ? LIMIT 1');
            $stmt->execute([$sessionUser['user_id']]);
            $row = $stmt->fetch();

            if (!$row || !password_verify($currentPassword, $row['password'])) {
                jsonResponse([
                    'success' => false,
                    'message' => 'รหัสผ่านปัจจุบันไม่ถูกต้อง'
                ], 401);
            }

            $newHash = password_hash($newPassword, PASSWORD_BCRYPT);
            $upd = $conn->prepare('UPDATE users SET password = ? WHERE user_id = ?');
            $upd->execute([$newHash, $sessionUser['user_id']]);

            jsonResponse([
                'success' => true,
                'message' => 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว'
            ]);
        } catch (PDOException $e) {
            error_log('Change Password Error: ' . $e->getMessage());
            jsonResponse([
                'success' => false,
                'message' => 'เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน'
            ], 500);
        }
    }

    // Default: update_profile
    $fullname = trim($data['fullname'] ?? '');
    $email = trim($data['email'] ?? '');
    $phone = trim($data['phone'] ?? '');

    if ($fullname === '' || $email === '' || $phone === '') {
        jsonResponse([
            'success' => false,
            'message' => 'กรุณากรอกชื่อ-นามสกุล อีเมล และเบอร์โทรศัพท์ให้ครบถ้วน'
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

    try {
        $dup = $conn->prepare('SELECT user_id FROM users WHERE email = ? AND user_id <> ? LIMIT 1');
        $dup->execute([$email, $sessionUser['user_id']]);
        if ($dup->fetch()) {
            jsonResponse([
                'success' => false,
                'message' => 'อีเมลนี้ถูกใช้งานโดยบัญชีอื่นแล้ว'
            ], 409);
        }

        $upd = $conn->prepare('
            UPDATE users
            SET fullname = ?, email = ?, phone = ?
            WHERE user_id = ?
        ');
        $upd->execute([$fullname, $email, $phone, $sessionUser['user_id']]);

        $_SESSION['user']['fullname'] = $fullname;
        $_SESSION['user']['email'] = $email;
        $_SESSION['user']['phone'] = $phone;

        jsonResponse([
            'success' => true,
            'message' => 'บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว',
            'user' => $_SESSION['user']
        ]);
    } catch (PDOException $e) {
        error_log('Update Profile Error: ' . $e->getMessage());
        jsonResponse([
            'success' => false,
            'message' => 'เกิดข้อผิดพลาดในการบันทึกข้อมูลส่วนตัว'
        ], 500);
    }
}

jsonResponse(['success' => false, 'message' => 'Method Not Allowed'], 405);
