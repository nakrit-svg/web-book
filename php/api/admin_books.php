<?php
require_once __DIR__ . '/../helpers.php';
require_once __DIR__ . '/../db.php';

requireAdmin();
$method = $_SERVER['REQUEST_METHOD'];

function validateCoverUrl($url) {
    if ($url === '') {
        return null;
    }
    if (strlen($url) > 500 || !filter_var($url, FILTER_VALIDATE_URL)) {
        jsonResponse([
            'success' => false,
            'message' => 'รูปแบบ URL รูปปกไม่ถูกต้อง หรือยาวเกิน 500 ตัวอักษร'
        ], 400);
    }
    $scheme = strtolower((string)parse_url($url, PHP_URL_SCHEME));
    if ($scheme !== 'http' && $scheme !== 'https') {
        jsonResponse([
            'success' => false,
            'message' => 'URL รูปปกต้องขึ้นต้นด้วย http:// หรือ https:// เท่านั้น'
        ], 400);
    }
    return $url;
}

function deleteLocalCoverIfOwned($coverPath) {
    if (!is_string($coverPath) || strpos($coverPath, 'uploads/covers/') !== 0) {
        return;
    }
    $filename = basename($coverPath);
    $fullPath = dirname(dirname(__DIR__)) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'covers' . DIRECTORY_SEPARATOR . $filename;
    if (is_file($fullPath)) {
        @unlink($fullPath);
    }
}

function handleCoverUpload($fileFieldName) {
    if (!isset($_FILES[$fileFieldName]) || $_FILES[$fileFieldName]['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    $file = $_FILES[$fileFieldName];
    if ($file['error'] !== UPLOAD_ERR_OK) {
        jsonResponse([
            'success' => false,
            'message' => 'อัปโหลดไฟล์รูปปกไม่สำเร็จ (รหัสข้อผิดพลาด: ' . $file['error'] . ')'
        ], 400);
    }

    if ($file['size'] > 3 * 1024 * 1024) {
        jsonResponse([
            'success' => false,
            'message' => 'ขนาดไฟล์รูปปกต้องไม่เกิน 3 MB'
        ], 400);
    }

    $ext = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
    $allowedExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
    if (!in_array($ext, $allowedExt, true)) {
        jsonResponse([
            'success' => false,
            'message' => 'รองรับเฉพาะไฟล์รูปภาพนามสกุล JPG, PNG, WEBP หรือ GIF เท่านั้น'
        ], 400);
    }

    $imgInfo = @getimagesize($file['tmp_name']);
    if ($imgInfo === false) {
        jsonResponse([
            'success' => false,
            'message' => 'ไฟล์ที่อัปโหลดไม่ใช่ไฟล์รูปภาพที่ถูกต้อง'
        ], 400);
    }

    $uploadDir = dirname(dirname(__DIR__)) . DIRECTORY_SEPARATOR . 'uploads' . DIRECTORY_SEPARATOR . 'covers';
    if (!is_dir($uploadDir) && !mkdir($uploadDir, 0755, true)) {
        jsonResponse([
            'success' => false,
            'message' => 'ไม่สามารถสร้างโฟลเดอร์สำหรับเก็บรูปปกได้'
        ], 500);
    }

    $filename = 'cover_' . time() . '_' . bin2hex(random_bytes(4)) . '.' . $ext;
    $destPath = $uploadDir . DIRECTORY_SEPARATOR . $filename;

    if (!move_uploaded_file($file['tmp_name'], $destPath)) {
        jsonResponse([
            'success' => false,
            'message' => 'ไม่สามารถบันทึกไฟล์รูปปกได้'
        ], 500);
    }

    return 'uploads/covers/' . $filename;
}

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
                b.cover_image,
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
            $check = $conn->prepare('SELECT status, cover_image FROM books WHERE book_id = ?');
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
            deleteLocalCoverIfOwned($book['cover_image']);

            jsonResponse(['success' => true, 'message' => 'ลบรายการหนังสือเรียบร้อยแล้ว']);
        } catch (PDOException $e) {
            error_log('Admin Book Delete Error: ' . $e->getMessage());
            jsonResponse(['success' => false, 'message' => 'ไม่สามารถลบหนังสือได้'], 500);
        }
    }

    if ($action === 'update_cover') {
        $bookId = isset($data['book_id']) ? (int)$data['book_id'] : 0;
        if ($bookId <= 0) {
            jsonResponse(['success' => false, 'message' => 'รหัสหนังสือไม่ถูกต้อง'], 400);
        }

        $uploadedPath = null;
        try {
            $check = $conn->prepare('SELECT cover_image FROM books WHERE book_id = ? LIMIT 1');
            $check->execute([$bookId]);
            $existing = $check->fetch();
            if (!$existing) {
                jsonResponse(['success' => false, 'message' => 'ไม่พบหนังสือที่ต้องการเปลี่ยนรูปปก'], 404);
            }

            $coverUrl = validateCoverUrl(trim($data['cover_image'] ?? ''));
            $uploadedPath = handleCoverUpload('cover_file');
            $finalCover = $uploadedPath !== null ? $uploadedPath : $coverUrl;

            if ($finalCover === null) {
                jsonResponse(['success' => false, 'message' => 'กรุณาเลือกไฟล์รูปปกหนังสือ'], 400);
            }

            $upd = $conn->prepare('UPDATE books SET cover_image = ? WHERE book_id = ?');
            $upd->execute([$finalCover, $bookId]);

            if ($existing['cover_image'] && $existing['cover_image'] !== $finalCover) {
                deleteLocalCoverIfOwned($existing['cover_image']);
            }

            jsonResponse([
                'success' => true,
                'message' => 'อัปเดตรูปปกหนังสือเรียบร้อยแล้ว',
                'cover_image' => $finalCover
            ]);
        } catch (PDOException $e) {
            deleteLocalCoverIfOwned($uploadedPath);
            error_log('Admin Book Cover Update Error: ' . $e->getMessage());
            jsonResponse(['success' => false, 'message' => 'ไม่สามารถอัปเดตรูปปกหนังสือได้'], 500);
        }
    }

    // Create new book
    $isbn = trim($data['isbn'] ?? '');
    $title = trim($data['title'] ?? '');
    $author = trim($data['author'] ?? '');
    $categoryId = isset($data['category_id']) ? (int)$data['category_id'] : 0;
    $description = trim($data['description'] ?? '');
    $coverUrl = validateCoverUrl(trim($data['cover_image'] ?? ''));

    if ($isbn === '' || $title === '' || $author === '' || $categoryId <= 0) {
        jsonResponse([
            'success' => false,
            'message' => 'กรุณากรอกรหัส ISBN, ชื่อหนังสือ, ผู้แต่ง และเลือกหมวดหมู่ให้ครบถ้วน'
        ], 400);
    }

    $uploadedPath = null;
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

        $uploadedPath = handleCoverUpload('cover_file');
        $finalCover = $uploadedPath !== null ? $uploadedPath : $coverUrl;

        $stmt = $conn->prepare('
            INSERT INTO books (isbn, title, author, category_id, description, cover_image, status)
            VALUES (?, ?, ?, ?, ?, ?, "available")
        ');
        $stmt->execute([$isbn, $title, $author, $categoryId, $description, $finalCover]);

        jsonResponse([
            'success' => true,
            'message' => 'เพิ่มหนังสือ "' . $title . '" เรียบร้อยแล้ว',
            'book_id' => (int)$conn->lastInsertId(),
            'cover_image' => $finalCover
        ], 201);
    } catch (PDOException $e) {
        deleteLocalCoverIfOwned($uploadedPath);
        error_log('Admin Book Create Error: ' . $e->getMessage());
        jsonResponse(['success' => false, 'message' => 'เกิดข้อผิดพลาดในการเพิ่มหนังสือ'], 500);
    }
}

jsonResponse(['success' => false, 'message' => 'Method Not Allowed'], 405);
