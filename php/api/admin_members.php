<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireMethod('GET');
requireAdmin();

try {
    syncOverdueLoans($conn);

    $stmt = $conn->query('
        SELECT
            u.user_id,
            u.fullname,
            u.username,
            u.email,
            u.phone,
            u.role,
            u.created_at,
            SUM(CASE WHEN br.status IN ("borrowed", "overdue") THEN 1 ELSE 0 END) AS active_loans,
            COUNT(br.loan_id) AS total_loans
        FROM users u
        LEFT JOIN borrow_records br ON u.user_id = br.user_id
        WHERE u.role = "member"
        GROUP BY u.user_id, u.fullname, u.username, u.email, u.phone, u.role, u.created_at
        ORDER BY u.user_id DESC
    ');
    $members = $stmt->fetchAll();

    jsonResponse([
        'success' => true,
        'members' => $members
    ]);
} catch (PDOException $e) {
    error_log('Admin Members Error: ' . $e->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'ไม่สามารถโหลดข้อมูลสมาชิกได้'
    ], 500);
}
