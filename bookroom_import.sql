-- ============================================================
-- Bookroom: Mobile Library Borrowing & Returning System
-- Database Schema (InnoDB, UTF8MB4) with PK/FK & Seed Data
-- ============================================================

CREATE DATABASE IF NOT EXISTS bookroom
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE bookroom;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS borrow_records;
DROP TABLE IF EXISTS books;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. ตารางผู้ใช้งานระบบ (สมาชิกและผู้ดูแลระบบ)
CREATE TABLE users (
    user_id INT AUTO_INCREMENT PRIMARY KEY,
    fullname VARCHAR(150) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    phone VARCHAR(20) NOT NULL DEFAULT '',
    password VARCHAR(255) NOT NULL,
    role ENUM('admin', 'member') NOT NULL DEFAULT 'member',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. ตารางหมวดหมู่หนังสือ
CREATE TABLE categories (
    category_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. ตารางหนังสือ
CREATE TABLE books (
    book_id INT AUTO_INCREMENT PRIMARY KEY,
    isbn VARCHAR(30) NOT NULL UNIQUE,
    title VARCHAR(200) NOT NULL,
    author VARCHAR(150) NOT NULL,
    category_id INT NOT NULL,
    description TEXT,
    cover_image VARCHAR(500) NULL DEFAULT NULL,
    status ENUM('available', 'borrowed') NOT NULL DEFAULT 'available',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_books_category
        FOREIGN KEY (category_id) REFERENCES categories(category_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. ตารางบันทึกการยืม-คืนหนังสือ
CREATE TABLE borrow_records (
    loan_id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    book_id INT NOT NULL,
    borrow_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE NULL DEFAULT NULL,
    status ENUM('borrowed', 'returned', 'overdue') NOT NULL DEFAULT 'borrowed',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_loans_user
        FOREIGN KEY (user_id) REFERENCES users(user_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_loans_book
        FOREIGN KEY (book_id) REFERENCES books(book_id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    INDEX idx_loans_status_due (status, due_date)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- ข้อมูลตัวอย่างสำหรับทดสอบ (ไม่น้อยกว่า 3 รายการต่อตาราง)
-- รหัสผ่าน Admin: admin1234
-- รหัสผ่าน Member ทุกคน: 12345678
-- ============================================================

INSERT INTO users (user_id, fullname, username, email, phone, password, role) VALUES
(1, 'ผู้ดูแลระบบ Bookroom', 'admin', 'admin@bookroom.local', '0800000001', '$2y$10$6Wpu.mSwmeJXqnToTtyXROibAy2SYZnDPQ912LW7Nf5ZH/PxLPn2K', 'admin'),
(2, 'นรินทร์ ใจดี', 'narin', 'narin@example.com', '0812345678', '$2y$10$KO6OriKSwsNmiZYioZC39uC2ij1SUyNhin.76CEgd9nweTo5nQVxW', 'member'),
(3, 'พิมพ์ชนก แก้วใส', 'pimchanok', 'pimchanok@example.com', '0823456789', '$2y$10$KO6OriKSwsNmiZYioZC39uC2ij1SUyNhin.76CEgd9nweTo5nQVxW', 'member'),
(4, 'กิตติพงษ์ สุขใจ', 'kittipong', 'kittipong@example.com', '0834567890', '$2y$10$KO6OriKSwsNmiZYioZC39uC2ij1SUyNhin.76CEgd9nweTo5nQVxW', 'member');

INSERT INTO categories (category_id, name) VALUES
(1, 'เทคโนโลยี'),
(2, 'ธุรกิจ'),
(3, 'พัฒนาตนเอง'),
(4, 'วรรณกรรม');

INSERT INTO books (book_id, isbn, title, author, category_id, description, status) VALUES
(1, '978-0735211292', 'Atomic Habits', 'James Clear', 3, 'หนังสือเกี่ยวกับการสร้างนิสัยที่ดีและการพัฒนาตนเองอย่างต่อเนื่องทีละเล็กทีละน้อย', 'borrowed'),
(2, '978-0132350884', 'Clean Code', 'Robert C. Martin', 1, 'แนวทางการเขียนโปรแกรมที่มีคุณภาพ อ่านง่าย และดูแลรักษาได้ในระยะยาว', 'available'),
(3, '978-1612680194', 'Rich Dad Poor Dad', 'Robert Kiyosaki', 2, 'แนวคิดทางการเงิน การลงทุน และการสร้างอิสรภาพทางการเงินสำหรับคนยุคใหม่', 'borrowed'),
(4, '978-0156012195', 'The Little Prince', 'Antoine de Saint-Exupery', 4, 'วรรณกรรมคลาสสิกระดับโลกเกี่ยวกับมิตรภาพ ความรัก และการมองโลกด้วยหัวใจ', 'available'),
(5, '978-0201633610', 'Design Patterns', 'Erich Gamma', 1, 'รูปแบบการออกแบบซอฟต์แวร์เชิงวัตถุที่เป็นมาตรฐานสำหรับวิศวกรซอฟต์แวร์', 'available'),
(6, '978-0262046305', 'Introduction to Algorithms', 'Thomas H. Cormen', 1, 'ตำราอัลกอริทึมและโครงสร้างข้อมูลที่ครอบคลุมทั้งทฤษฎีและการประยุกต์ใช้งาน', 'available');

INSERT INTO borrow_records (loan_id, user_id, book_id, borrow_date, due_date, return_date, status) VALUES
(1, 2, 1, DATE_SUB(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY), NULL, 'borrowed'),
(2, 3, 2, DATE_SUB(CURDATE(), INTERVAL 12 DAY), DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_SUB(CURDATE(), INTERVAL 6 DAY), 'returned'),
(3, 4, 3, DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_SUB(CURDATE(), INTERVAL 3 DAY), NULL, 'overdue'),
(4, 2, 6, DATE_SUB(CURDATE(), INTERVAL 15 DAY), DATE_SUB(CURDATE(), INTERVAL 8 DAY), DATE_SUB(CURDATE(), INTERVAL 9 DAY), 'returned');
