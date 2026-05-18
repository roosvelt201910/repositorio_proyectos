<?php
require_once 'includes/config.php';
require_once 'includes/auth.php';
// Llamada a la función logout
logout();

// Redirigir al login
header('Location: ' . SITE_URL . '/login.php');
exit();
?>


