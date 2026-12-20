<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireMethod('GET');
requireAdmin();

try {
    syncOverdueLoans($conn);

    $bookStats = $conn->query('
        SELECT
            COUNT(*) AS total_books,
            SUM(CASE WHEN status = "available" THEN 1 ELSE 0 END) AS available_books,
            SUM(CASE WHEN status = "borrowed" THEN 1 ELSE 0 END) AS borrowed_books
        FROM books
    ')->fetch();

    $overdueCount = (int)$conn->query('
        SELECT COUNT(*) FROM borrow_records WHERE status = "overdue"
    ')->fetchColumn();

    $memberCount = (int)$conn->query('
        SELECT COUNT(*) FROM users WHERE role = "member"
    ')->fetchColumn();

    $recentLoans = $conn->query('
        SELECT
            br.loan_id,
            u.user_id,
            u.fullname,
            u.username,
            b.book_id,
            b.title AS book_title,
            br.borrow_date,
            br.due_date,
            br.return_date,
            br.status
        FROM borrow_records br
        INNER JOIN users u ON br.user_id = u.user_id
        INNER JOIN books b ON br.book_id = b.book_id
        ORDER BY br.loan_id DESC
        LIMIT 8
    ')->fetchAll();

    $categories = $conn->query('
        SELECT
            c.category_id,
            c.name,
            COUNT(b.book_id) AS book_count
        FROM categories c
        LEFT JOIN books b ON c.category_id = b.category_id
        GROUP BY c.category_id, c.name
        ORDER BY book_count DESC, c.category_id ASC
    ')->fetchAll();

    jsonResponse([
        'success' => true,
        'stats' => [
            'total_books' => (int)($bookStats['total_books'] ?? 0),
            'available_books' => (int)($bookStats['available_books'] ?? 0),
            'borrowed_books' => (int)($bookStats['borrowed_books'] ?? 0),
            'overdue_loans' => $overdueCount,
            'total_members' => $memberCount
        ],
        'recent_loans' => $recentLoans,
        'categories' => $categories
    ]);
} catch (PDOException $e) {
    error_log('Admin Dashboard Error: ' . $e->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'ไม่สามารถโหลดข้อมูลแดชบอร์ดได้'
    ], 500);
}
