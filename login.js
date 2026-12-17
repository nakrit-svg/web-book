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