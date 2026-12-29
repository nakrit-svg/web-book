<?php
// การเชื่อมต่อฐานข้อมูล MySQL ด้วย PDO (รองรับ PHP 7.3+)
$host = getenv('DB_HOST') !== false ? getenv('DB_HOST') : 'localhost';
$dbname = getenv('DB_NAME') !== false ? getenv('DB_NAME') : 'bookroom';
$dbuser = getenv('DB_USER') !== false ? getenv('DB_USER') : 'root';
$dbpass = getenv('DB_PASS') !== false ? getenv('DB_PASS') : ''; // ตั้งรหัสผ่านเครื่องใน php/db.local.php

if (is_file(__DIR__ . '/db.local.php')) {
    require __DIR__ . '/db.local.php';
}

try {
    $conn = new PDO(
        "mysql:host=$host;dbname=$dbname;charset=utf8mb4",
        $dbuser,
        $dbpass,
        array(
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false
        )
    );
} catch (PDOException $e) {
    error_log('Bookroom DB Error: ' . $e->getMessage());
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
        http_response_code(500);
    }
    echo json_encode(array(
        'success' => false,
        'message' => 'ไม่สามารถเชื่อมต่อฐานข้อมูลได้ กรุณาตรวจสอบการตั้งค่า MySQL ใน php/db.php'
    ), JSON_UNESCAPED_UNICODE);
    exit;
}
