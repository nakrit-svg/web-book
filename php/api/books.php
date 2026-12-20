<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireMethod('GET');

$search = trim($_GET['search'] ?? '');
$categoryId = isset($_GET['category_id']) ? (int)$_GET['category_id'] : 0;
$status = trim($_GET['status'] ?? '');

try {
    syncOverdueLoans($conn);

    $sql = '
        SELECT
            b.book_id,
            b.isbn,
            b.title,
            b.author,
            b.category_id,
            c.name AS category_name,
            b.description,
            b.status,
            b.created_at
        FROM books b
        INNER JOIN categories c ON b.category_id = c.category_id
        WHERE 1 = 1
    ';
    $params = [];

    if ($search !== '') {
        $sql .= ' AND (b.title LIKE ? OR b.author LIKE ? OR b.isbn LIKE ? OR c.name LIKE ?)';
        $like = '%' . $search . '%';
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
        $params[] = $like;
    }

    if ($categoryId > 0) {
        $sql .= ' AND b.category_id = ?';
        $params[] = $categoryId;
    }

    if ($status === 'available' || $status === 'borrowed') {
        $sql .= ' AND b.status = ?';
        $params[] = $status;
    }

    $sql .= ' ORDER BY b.book_id DESC';

    $stmt = $conn->prepare($sql);
    $stmt->execute($params);
    $books = $stmt->fetchAll();

    $catStmt = $conn->query('SELECT category_id, name FROM categories ORDER BY category_id ASC');
    $categories = $catStmt->fetchAll();

    $summaryStmt = $conn->query('
        SELECT
            COUNT(*) AS total_books,
            SUM(CASE WHEN status = "available" THEN 1 ELSE 0 END) AS available_books,
            SUM(CASE WHEN status = "borrowed" THEN 1 ELSE 0 END) AS borrowed_books
        FROM books
    ');
    $summary = $summaryStmt->fetch();

    jsonResponse([
        'success' => true,
        'books' => $books,
        'categories' => $categories,
        'summary' => [
            'total_books' => (int)($summary['total_books'] ?? 0),
            'available_books' => (int)($summary['available_books'] ?? 0),
            'borrowed_books' => (int)($summary['borrowed_books'] ?? 0)
        ]
    ]);
} catch (PDOException $e) {
    error_log('Books GET Error: ' . $e->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'ไม่สามารถโหลดรายการหนังสือได้'
    ], 500);
}
