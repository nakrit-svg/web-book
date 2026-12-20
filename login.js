lucide.createIcons();

function togglePassword(inputId, button) {
    const input = document.getElementById(inputId);
    if (input.type === 'password') {
        input.type = 'text';
        button.innerHTML = '<i data-lucide="eye-off"></i>';
    } else {
        input.type = 'password';
        button.innerHTML = '<i data-lucide="eye"></i>';
    }
    lucide.createIcons();
}

function showAuthAlert(message, type) {
    const box = document.getElementById('authAlert');
    box.textContent = message;
    box.className = 'auth-alert ' + (type === 'success' ? 'success' : 'error');
    box.hidden = false;
}

(function initLoginPage() {
    const roleInput = document.getElementById('loginRole');
    const roleTabs = document.querySelectorAll('.role-tab');

    function setActiveRole(role) {
        const normalized = role === 'admin' ? 'admin' : 'member';
        roleInput.value = normalized;
        roleTabs.forEach(function (btn) {
            btn.classList.toggle('active', btn.dataset.role === normalized);
        });
    }

    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('role') === 'admin') {
        setActiveRole('admin');
    }

    roleTabs.forEach(function (btn) {
        btn.addEventListener('click', function () {
            setActiveRole(btn.dataset.role);
        });
    });

    const form = document.getElementById('loginForm');
    form.addEventListener('submit', async function (e) {
        e.preventDefault();

        const username = document.getElementById('username').value.trim();
        const password = document.getElementById('password').value;
        const role = roleInput.value;

        if (!username || !password) {
            showAuthAlert('กรุณากรอกชื่อผู้ใช้งาน/อีเมล และรหัสผ่านให้ครบถ้วน', 'error');
            return;
        }

        const submitBtn = form.querySelector('.submit-button');
        submitBtn.disabled = true;

        try {
            const res = await fetch('php/api/login.php', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: username, password: password, role: role })
            });
            const data = await res.json();

            if (!res.ok || !data.success) {
                showAuthAlert(data.message || 'เข้าสู่ระบบไม่สำเร็จ', 'error');
                submitBtn.disabled = false;
                return;
            }

            showAuthAlert(data.message || 'เข้าสู่ระบบสำเร็จ กำลังพาไปยังหน้าหลัก...', 'success');
            setTimeout(function () {
                window.location.href = data.redirect || 'member.html';
            }, 500);
        } catch (err) {
            showAuthAlert('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง', 'error');
            submitBtn.disabled = false;
        }
    });
})();
