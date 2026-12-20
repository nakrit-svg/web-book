<?php
require_once __DIR__ . '/../helpers.php';

startAppSession();
if (!isset($_SESSION['user']) || empty($_SESSION['user']['user_id'])) {
    jsonResponse([
        'success' => true,
        'authenticated' => false,
        'user' => null
    ]);
}

jsonResponse([
    'success' => true,
    'authenticated' => true,
    'user' => $_SESSION['user']
]);
