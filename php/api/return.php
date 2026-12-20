<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireMethod('POST');
$user = requireLogin();
$data = getRequestData();

$loanId = isset($data['loan_id']) ? (int)$data['loan_id'] : 0;

if ($loanId <= 0) {
    jsonResponse([
        'success' => false,
        'message' => 'กรุณาระบุรหัสรายการยืมที่ต้องการคืน'
    ], 400);
}

try {
    $conn->beginTransaction();

    $loanStmt = $conn->prepare('
        SELECT br.loan_id, br.user_id, br.book_id, br.return_date, b.title
        FROM borrow_records br
        INNER JOIN books b ON br.book_id = b.book_id
        WHERE br.loan_id = ?
        FOR UPDATE
    ');
    $loanStmt->execute([$loanId]);
    $loan = $loanStmt->fetch();

    if (!$loan) {
        $conn->rollBack();
        jsonResponse([
            'success' => false,
            'message' => 'ไม่พบรายการยืมหนังสือนี้'
        ], 404);
    }

    if ($user['role'] !== 'admin' && (int)$loan['user_id'] !== (int)$user['user_id']) {
        $conn->rollBack();
        jsonResponse([
            'success' => false,
            'message' => 'คุณไม่มีสิทธิ์คืนหนังสือรายการนี้'
        ], 403);
    }

    if ($loan['return_date'] !== null) {
        $conn->rollBack();
        jsonResponse([
            'success' => false,
            'message' => 'หนังสือรายการนี้ถูกคืนเรียบร้อยแล้ว'
        ], 409);
    }

    $updateLoan = $conn->prepare('
        UPDATE borrow_records
        SET return_date = CURDATE(), status = "returned"
        WHERE loan_id = ?
    ');
    $updateLoan->execute([$loanId]);

    $updateBook = $conn->prepare('UPDATE books SET status = "available" WHERE book_id = ?');
    $updateBook->execute([$loan['book_id']]);

    $conn->commit();

    jsonResponse([
        'success' => true,
        'message' => 'คืนหนังสือ "' . $loan['title'] . '" เรียบร้อยแล้ว'
    ]);
} catch (PDOException $e) {
    if ($conn->inTransaction()) {
        $conn->rollBack();
    }
    error_log('Return Error: ' . $e->getMessage());
    jsonResponse([
        'success' => false,
        'message' => 'เกิดข้อผิดพลาดในการคืนหนังสือ'
    ], 500);
}
