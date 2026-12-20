<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireMethod('GET');
requireAdmin();

$filter = trim($_GET['filter'] ?? 'active'); // active | all | returned | overdue

try {
    syncOverdueLoans($conn);

    $sql = '
        SELECT
            br.loan_id,
            u.user_id,
            u.fullname,
            u.username,
            u.phone,
            b.book_id,
            b.isbn,
            b.title AS book_title,
            b.author,
            c.name AS category_name,
            br.borrow_date,
            br.due_date,
            br.return_date,
            br.status,
            DATEDIFF(br.due_date, CURDATE()) AS days_left
        FROM borrow_records br
        INNER JOIN users u ON br.user_id = u.user_id
        INNER JOIN books b ON br.book_id = b.book_id
        INNER JOIN categories c ON b.category_id = c.category_id
        WHERE 1 = 1
    ';

    if ($filter === 'active') {
        $sql .= ' AND br.status IN ("borrowed", "overdue")';
    } elseif ($filter === 'overdue') {
        $sql .= ' AND br.status = "overdue"';
    } elseif ($filter === 'returned') {
        $sql .= ' AND br.status = "returned"';
    }

    $sql .= ' ORDER BY br.loan_id DESC';

    $loans = $conn->query($sql)->fetchAll();

    jsonResponse([
        'success' => true,
        'loans' => $loans
    ]);
} catch (PDOException $e) {
    error_log('Admin Loans Error: ' . $e->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'ไม่สามารถโหลดรายการหนังสือที่ถูกยืมได้'
    ], 500);
}
