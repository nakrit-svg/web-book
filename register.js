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

function showRegisterAlert(message, type) {
    const box = document.getElementById('registerAlert');
    box.textContent = message;
    box.className = 'auth-alert ' + (type === 'success' ? 'success' : 'error');
    box.hidden = false;
}

document.getElementById('registerForm').addEventListener('submit', async function (e) {
    e.preventDefault();

    const fullname = document.getElementById('fullname').value.trim();
    const username = document.getElementById('username').value.trim();
    const email = document.getElementById('email').value.trim();
    const phone = document.getElementById('phone').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;
    const terms = document.getElementById('terms').checked;

    if (!fullname || !username || !email || !phone || !password || !confirmPassword) {
        showRegisterAlert('กรุณากรอกข้อมูลให้ครบถ้วนทุกช่อง', 'error');
        return;
    }

    if (username.length < 4) {
        showRegisterAlert('ชื่อผู้ใช้งานต้องมีอย่างน้อย 4 ตัวอักษร', 'error');
        return;
    }

    if (!/^[0-9]{9,10}$/.test(phone)) {
        showRegisterAlert('เบอร์โทรศัพท์ต้องเป็นตัวเลข 9-10 หลัก', 'error');
        return;
    }

    if (password.length < 8) {
        showRegisterAlert('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร', 'error');
        return;
    }

    if (password !== confirmPassword) {
        showRegisterAlert('รหัสผ่านและการยืนยันรหัสผ่านไม่ตรงกัน', 'error');
        return;
    }

    if (!terms) {
        showRegisterAlert('กรุณายอมรับเงื่อนไขการใช้งานก่อนสมัครสมาชิก', 'error');
        return;
    }

    const submitBtn = this.querySelector('.submit-button');
    submitBtn.disabled = true;

    try {
        const res = await fetch('php/api/register.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                fullname: fullname,
                username: username,
                email: email,
                phone: phone,
                password: password,
                confirm_password: confirmPassword
            })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
            showRegisterAlert(data.message || 'สมัครสมาชิกไม่สำเร็จ', 'error');
            submitBtn.disabled = false;
            return;
        }

        showRegisterAlert(data.message || 'สมัครสมาชิกสำเร็จ กำลังพาไปหน้าเข้าสู่ระบบ...', 'success');
        setTimeout(function () {
            window.location.href = 'login.html?role=member';
        }, 1100);
    } catch (err) {
        showRegisterAlert('ไม่สามารถเชื่อมต่อเซิร์ฟเวอร์ได้ กรุณาลองใหม่อีกครั้ง', 'error');
        submitBtn.disabled = false;
    }
});
