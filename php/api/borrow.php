<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireMethod('POST');
$user = requireLogin();
$data = getRequestData();

$bookId = isset($data['book_id']) ? (int)$data['book_id'] : 0;
$days = isset($data['days']) ? (int)$data['days'] : 7;

if ($bookId <= 0) {
    jsonResponse([
        'success' => false,
        'message' => 'กรุณาเลือกหนังสือที่ต้องการยืม'
    ], 400);
}

if ($days < 1 || $days > 30) {
    jsonResponse([
        'success' => false,
        'message' => 'จำนวนวันยืมต้องอยู่ระหว่าง 1 ถึง 30 วัน'
    ], 400);
}

try {
    $conn->beginTransaction();

    $bookStmt = $conn->prepare('SELECT book_id, title, status FROM books WHERE book_id = ? FOR UPDATE');
    $bookStmt->execute([$bookId]);
    $book = $bookStmt->fetch();

    if (!$book) {
        $conn->rollBack();
        jsonResponse([
            'success' => false,
            'message' => 'ไม่พบข้อมูลหนังสือในระบบ'
        ], 404);
    }

    if ($book['status'] !== 'available') {
        $conn->rollBack();
        jsonResponse([
            'success' => false,
            'message' => 'หนังสือ "' . $book['title'] . '" ถูกยืมไปแล้ว ไม่สามารถยืมซ้ำได้'
        ], 409);
    }

    $insertLoan = $conn->prepare('
        INSERT INTO borrow_records (user_id, book_id, borrow_date, due_date, status)
        VALUES (?, ?, CURDATE(), DATE_ADD(CURDATE(), INTERVAL ? DAY), "borrowed")
    ');
    $insertLoan->execute([$user['user_id'], $bookId, $days]);
    $loanId = (int)$conn->lastInsertId();

    $updateBook = $conn->prepare('UPDATE books SET status = "borrowed" WHERE book_id = ?');
    $updateBook->execute([$bookId]);

    $conn->commit();

    jsonResponse([
        'success' => true,
        'message' => 'ยืมหนังสือ "' . $book['title'] . '" สำเร็จ กำหนดคืนภายใน ' . $days . ' วัน',
        'loan_id' => $loanId
    ], 201);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log('Borrow Error: ' . $e->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'เกิดข้อผิดพลาดในการทำรายการยืมหนังสือ'
    ], 500);
}
