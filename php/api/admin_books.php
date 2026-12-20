<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireAdmin();
$method = $_SERVER['REQUEST_METHOD'];

if ($method === 'GET') {
    try {
        $books = $conn->query('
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
            ORDER BY b.book_id DESC
        ')->fetchAll();

        $categories = $conn->query('SELECT category_id, name FROM categories ORDER BY category_id ASC')->fetchAll();

        jsonResponse([
            'success' => true,
            'books' => $books,
            'categories' => $categories
        ]);
    } catch (PDOException $e) {
        error_log('Admin Books GET Error: ' . $e->getMessage());
        jsonResponse(['success' => false, 'message' => 'ไม่สามารถโหลดรายการหนังสือได้'], 500);
    }
}

if ($method === 'POST') {
    $data = getRequestData();
    $action = trim($data['action'] ?? 'create');

    if ($action === 'delete') {
        $bookId = isset($data['book_id']) ? (int)$data['book_id'] : 0;
        if ($bookId <= 0) {
            jsonResponse(['success' => false, 'message' => 'รหัสหนังสือไม่ถูกต้อง'], 400);
        }

        try {
            $check = $conn->prepare('SELECT status FROM books WHERE book_id = ?');
            $check->execute([$bookId]);
            $book = $check->fetch();

            if (!$book) {
                jsonResponse(['success' => false, 'message' => 'ไม่พบหนังสือที่ต้องการลบ'], 404);
            }
            if ($book['status'] === 'borrowed') {
                jsonResponse(['success' => false, 'message' => 'ไม่สามารถลบหนังสือที่กำลังถูกยืมอยู่ได้'], 409);
            }

            $historyCount = $conn->prepare('SELECT COUNT(*) FROM borrow_records WHERE book_id = ?');
            $historyCount->execute([$bookId]);
            if ((int)$historyCount->fetchColumn() > 0) {
                jsonResponse([
                    'success' => false,
                    'message' => 'ไม่สามารถลบหนังสือที่มีประวัติการยืม-คืนในระบบได้ (ติดข้อจำกัด Foreign Key)'
                ], 409);
            }

            $del = $conn->prepare('DELETE FROM books WHERE book_id = ?');
            $del->execute([$bookId]);

            jsonResponse(['success' => true, 'message' => 'ลบรายการหนังสือเรียบร้อยแล้ว']);
        } catch (PDOException $e) {
            error_log('Admin Book Delete Error: ' . $e->getMessage());
            jsonResponse(['success' => false, 'message' => 'ไม่สามารถลบหนังสือได้'], 500);
        }
    }

    // Create new book
    $isbn = trim($data['isbn'] ?? '');
    $title = trim($data['title'] ?? '');
    $author = trim($data['author'] ?? '');
    $categoryId = isset($data['category_id']) ? (int)$data['category_id'] : 0;
    $description = trim($data['description'] ?? '');

    if ($isbn === '' || $title === '' || $author === '' || $categoryId <= 0) {
        jsonResponse([
            'success' => false,
            'message' => 'กรุณากรอกรหัส ISBN, ชื่อหนังสือ, ผู้แต่ง และเลือกหมวดหมู่ให้ครบถ้วน'
        ], 400);
    }

    try {
        $dup = $conn->prepare('SELECT book_id FROM books WHERE isbn = ? LIMIT 1');
        $dup->execute([$isbn]);
        if ($dup->fetch()) {
            jsonResponse([
                'success' => false,
                'message' => 'รหัส ISBN นี้มีอยู่ในระบบแล้ว'
            ], 409);
        }

        $catCheck = $conn->prepare('SELECT category_id FROM categories WHERE category_id = ? LIMIT 1');
        $catCheck->execute([$categoryId]);
        if (!$catCheck->fetch()) {
            jsonResponse([
                'success' => false,
                'message' => 'ไม่พบหมวดหมู่หนังสือที่เลือก'
            ], 400);
        }

        $stmt = $conn->prepare('
            INSERT INTO books (isbn, title, author, category_id, description, status)
            VALUES (?, ?, ?, ?, ?, "available")
        ');
        $stmt->execute([$isbn, $title, $author, $categoryId, $description]);

        jsonResponse([
            'success' => true,
            'message' => 'เพิ่มหนังสือ "' . $title . '" เรียบร้อยแล้ว',
            'book_id' => (int)$conn->lastInsertId()
        ], 201);
    } catch (PDOException $e) {
        error_log('Admin Book Create Error: ' . $e->getMessage());
        jsonResponse(['success' => false, 'message' => 'เกิดข้อผิดพลาดในการเพิ่มหนังสือ'], 500);
    }
}

jsonResponse(['success' => false, 'message' => 'Method Not Allowed'], 405);
