<?php
/**
 * Bookroom API Smoke Test (run: php -d zend.assertions=1 -d assert.exception=1 tests/smoke_test.php [base_url])
 * Tests auth, logout POST-only, borrow/double-borrow/return, cover upload/replace/delete, and cleans up test rows.
 */
$base = isset($argv[1]) ? rtrim($argv[1], '/') : 'http://127.0.0.1:8080/php/api';
$root = dirname(__DIR__) . DIRECTORY_SEPARATOR;

function req($method, $url, $body = null, $contentType = 'application/json', &$cookie = '') {
    $headers = '';
    if ($contentType !== null) $headers .= "Content-Type: $contentType\r\n";
    if ($cookie !== '') $headers .= "Cookie: $cookie\r\n";
    $opts = ['http' => ['method' => $method, 'header' => $headers, 'ignore_errors' => true]];
    if ($body !== null) $opts['http']['content'] = $body;
    $resp = file_get_contents($url, false, stream_context_create($opts));
    $status = 0;
    foreach ($http_response_header as $h) {
        if (preg_match('#^HTTP/\S+\s+(\d+)#', $h, $m)) $status = (int)$m[1];
        if (stripos($h, 'Set-Cookie:') === 0 && preg_match('/PHPSESSID=[^;]+/', $h, $cm)) $cookie = $cm[0];
    }
    return [$status, json_decode($resp, true)];
}

function reqMultipart($url, $fields, $fileName, $fileBytes, $cookie) {
    $b = '----BookroomSmoke' . bin2hex(random_bytes(4));
    $body = '';
    foreach ($fields as $k => $v) {
        $body .= "--$b\r\nContent-Disposition: form-data; name=\"$k\"\r\n\r\n$v\r\n";
    }
    if ($fileName !== null) {
        $body .= "--$b\r\nContent-Disposition: form-data; name=\"cover_file\"; filename=\"$fileName\"\r\nContent-Type: image/png\r\n\r\n$fileBytes\r\n";
    }
    $body .= "--$b--\r\n";
    return req('POST', $url, $body, "multipart/form-data; boundary=$b", $cookie);
}

$png = base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aK3cAAAAASUVORK5CYII=');

// 1. Public books list
$c = '';
list($st, $res) = req('GET', "$base/books.php", null, null, $c);
assert($st === 200 && !empty($res['success']), "GET books failed ($st)");
echo "1. GET books: OK\n";

// 2. Member login + profile + borrow + double-borrow (409) + return + logout
$memCookie = '';
list($st, $res) = req('POST', "$base/login.php", json_encode(['username' => 'narin', 'password' => '12345678', 'role' => 'member']), 'application/json', $memCookie);
assert($st === 200 && !empty($res['success']), "Member login failed ($st)");

list($st, $booksData) = req('GET', "$base/books.php?status=available", null, null, $memCookie);
assert($st === 200 && !empty($booksData['books']), "Need at least 1 available book to test borrow");
$availBookId = (int)$booksData['books'][0]['book_id'];

list($st, $res) = req('POST', "$base/borrow.php", json_encode(['book_id' => $availBookId, 'days' => 7]), 'application/json', $memCookie);
assert($st === 201 && !empty($res['success']), "Borrow failed ($st)");
$loanId = (int)$res['loan_id'];

list($st, $res) = req('POST', "$base/borrow.php", json_encode(['book_id' => $availBookId, 'days' => 7]), 'application/json', $memCookie);
assert($st === 409 && empty($res['success']), "Double borrow should be 409, got $st");

list($st, $res) = req('POST', "$base/return.php", json_encode(['loan_id' => $loanId]), 'application/json', $memCookie);
assert($st === 200 && !empty($res['success']), "Return failed ($st)");
echo "2. Member borrow -> double-borrow 409 -> return: OK\n";

// 3. Logout rejects GET (405) and accepts POST (200)
list($st, $res) = req('GET', "$base/logout.php", null, null, $memCookie);
assert($st === 405, "GET logout should be 405, got $st");
list($st, $res) = req('POST', "$base/logout.php", '', 'application/json', $memCookie);
assert($st === 200 && !empty($res['success']), "POST logout failed ($st)");
echo "3. Logout POST-only guard: OK\n";

// 4. Admin login + reject bad cover URL + reject fake PNG + upload PNG + replace cover + delete
$admCookie = '';
list($st, $res) = req('POST', "$base/login.php", json_encode(['username' => 'admin', 'password' => 'admin1234', 'role' => 'admin']), 'application/json', $admCookie);
assert($st === 200 && !empty($res['success']), "Admin login failed ($st)");

list($st, $res) = req('POST', "$base/admin_books.php", json_encode([
    'action' => 'create', 'isbn' => 'SMOKE-BADURL', 'title' => 'Bad', 'author' => 'A', 'category_id' => 1, 'cover_image' => 'javascript:alert(1)'
]), 'application/json', $admCookie);
assert($st === 400, "Bad URL should be 400, got $st");

list($st, $res) = reqMultipart("$base/admin_books.php", [
    'action' => 'create', 'isbn' => 'SMOKE-FAKEPNG', 'title' => 'Fake', 'author' => 'A', 'category_id' => '1'
], 'fake.png', 'not-png', $admCookie);
assert($st === 400, "Fake PNG should be 400, got $st");

$isbn = 'SMOKE-' . time();
list($st, $res) = reqMultipart("$base/admin_books.php", [
    'action' => 'create', 'isbn' => $isbn, 'title' => 'Smoke Book \\ Test', 'author' => 'Tester', 'category_id' => '1'
], 'c1.png', $png, $admCookie);
assert($st === 201 && !empty($res['success']), "Create with PNG failed ($st)");
$bookId = (int)$res['book_id'];
$c1 = $res['cover_image'];

list($st, $res) = reqMultipart("$base/admin_books.php", ['action' => 'update_cover', 'book_id' => (string)$bookId], 'c2.png', $png, $admCookie);
assert($st === 200 && !empty($res['success']), "Update cover failed ($st)");
$c2 = $res['cover_image'];
clearstatcache();
assert(!is_file($root . str_replace('/', DIRECTORY_SEPARATOR, $c1)), "Old cover not removed");

list($st, $res) = req('POST', "$base/admin_books.php", json_encode(['action' => 'delete', 'book_id' => $bookId]), 'application/json', $admCookie);
assert($st === 200 && !empty($res['success']), "Delete smoke book failed ($st)");
clearstatcache();
assert(!is_file($root . str_replace('/', DIRECTORY_SEPARATOR, $c2)), "New cover not removed on delete");
echo "4. Admin cover validation, upload, replace, and delete cleanup: OK\n";

echo "ALL SMOKE TESTS PASSED.\n";
