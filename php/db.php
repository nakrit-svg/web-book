<?php
$host = "localhost";
$dbname = "bookroom";
$dbuser = "root";
$dbpass = ""; // ใส่รหัสผ่าน MySQL ของคุณ

try {
    $conn = new PDO(
        "mysql:host=$host;dbname=$dbname;charset=utf8mb4",
        $dbuser,
        $dbpass
    );

    $conn->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
    $conn->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
    $conn->setAttribute(PDO::ATTR_EMULATE_PREPARES, false);

} catch (PDOException $e) {
    error_log($e->getMessage());
    exit("ไม่สามารถเชื่อมต่อฐานข้อมูลได้");
}
?>