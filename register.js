    lucide.createIcons();

    function togglePassword(inputId, button) {

        const input = document.getElementById(inputId);

        if (input.type === "password") {
            input.type = "text";
            button.innerHTML = '<i data-lucide="eye-off"></i>';
        } else {
            input.type = "password";
            button.innerHTML = '<i data-lucide="eye"></i>';
        }

        lucide.createIcons();
    }


    // Confirm Password Validation
    document.getElementById("registerForm").addEventListener("submit", function(e) {

        const password = document.getElementById("password").value;
        const confirmPassword = document.getElementById("confirm_password").value;

        if (password !== confirmPassword) {
            e.preventDefault();
            alert("รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน");
        }

    });