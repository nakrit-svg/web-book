<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireMethod('GET');
$user = requireLogin();

try {
    syncOverdueLoans($conn);

    $stmt = $conn->prepare('
        SELECT
            br.loan_id,
            br.book_id,
            b.title,
            b.author,
            b.isbn,
            b.cover_image,
            c.name AS category_name,
            br.borrow_date,
            br.due_date,
            br.return_date,
            br.status,
            DATEDIFF(br.due_date, CURDATE()) AS days_left
        FROM borrow_records br
        INNER JOIN books b ON br.book_id = b.book_id
        INNER JOIN categories c ON b.category_id = c.category_id
        WHERE br.user_id = ?
        ORDER BY br.loan_id DESC
    ');
    $stmt->execute([$user['user_id']]);
    $records = $stmt->fetchAll();

    $activeLoans = [];
    $returnedCount = 0;
    $dueSoonCount = 0;

    foreach ($records as $row) {
        if ($row['status'] === 'returned') {
            $returnedCount++;
        } else {
            $activeLoans[] = $row;
            if ((int)$row['days_left'] <= 3) {
                $dueSoonCount++;
            }
        }
    }

    jsonResponse([
        'success' => true,
        'active_loans' => $activeLoans,
        'history' => $records,
        'stats' => [
            'active_count' => count($activeLoans),
            'returned_count' => $returnedCount,
            'due_soon_count' => $dueSoonCount
        ]
    ]);
} catch (PDOException $e) {
    error_log('History Error: ' . $e->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'ไม่สามารถโหลดประวัติการยืม-คืนได้'
    ], 500);
}
