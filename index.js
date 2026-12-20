// Bookroom Home Page - เชื่อมต่อ PHP Backend API
let currentUser = null;
let categoriesLoaded = false;

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function initDate() {
    const dateElement = document.getElementById('current-date');
    if (dateElement) {
        dateElement.textContent = new Date().toLocaleDateString('th-TH', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }
}

async function checkSession() {
    try {
        const res = await fetch('php/api/me.php');
        const data = await res.json();
        if (data.success && data.authenticated && data.user) {
            currentUser = data.user;
            const dashUrl = currentUser.role === 'admin' ? 'admin.html' : 'member.html';
            const dashLabel = currentUser.role === 'admin' ? 'แดชบอร์ดผู้ดูแล' : 'แดชบอร์ดสมาชิก';

            const navActions = document.getElementById('navActions');
            if (navActions) {
                navActions.innerHTML = `
                    <a href="${dashUrl}" class="btn-primary">${dashLabel}</a>
                    <button type="button" class="btn-outline" id="homeLogoutBtn">ออกจากระบบ</button>
                `;
                document.getElementById('homeLogoutBtn').addEventListener('click', handleLogout);
            }

            const mobileAuth = document.getElementById('mobileAuthLink');
            if (mobileAuth) {
                mobileAuth.href = dashUrl;
                mobileAuth.innerHTML = '<i data-lucide="layout-dashboard"></i><span>แดชบอร์ด</span>';
            }
            const mobileReg = document.getElementById('mobileRegisterLink');
            if (mobileReg) {
                mobileReg.href = '#';
                mobileReg.innerHTML = '<i data-lucide="log-out"></i><span>ออก</span>';
                mobileReg.addEventListener('click', function (e) {
                    e.preventDefault();
                    handleLogout();
                });
            }
            lucide.createIcons();
        }
    } catch (err) {
        console.error(err);
    }
}

async function handleLogout() {
    await fetch('php/api/logout.php', { method: 'POST' });
    window.location.reload();
}

async function loadBooks() {
    const search = document.getElementById('homeSearch').value.trim();
    const categoryId = document.getElementById('homeCategory').value;
    const status = document.getElementById('homeStatus').value;
    const alertBox = document.getElementById('homeAlert');

    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (categoryId && categoryId !== '0') params.set('category_id', categoryId);
    if (status) params.set('status', status);

    try {
        alertBox.hidden = true;
        const res = await fetch('php/api/books.php?' + params.toString());
        const data = await res.json();

        if (!res.ok || !data.success) {
            throw new Error(data.message || 'ไม่สามารถโหลดข้อมูลหนังสือได้');
        }

        document.getElementById('homeTotalBooks').textContent = data.summary.total_books;
        document.getElementById('homeAvailableBooks').textContent = data.summary.available_books;
        document.getElementById('homeBorrowedBooks').textContent = data.summary.borrowed_books;

        if (!categoriesLoaded && Array.isArray(data.categories)) {
            const select = document.getElementById('homeCategory');
            data.categories.forEach(function (cat) {
                const opt = document.createElement('option');
                opt.value = cat.category_id;
                opt.textContent = cat.name;
                select.appendChild(opt);
            });
            categoriesLoaded = true;
        }

        renderBooks(data.books || []);
    } catch (err) {
        alertBox.textContent = err.message;
        alertBox.hidden = false;
        document.getElementById('homeBookGrid').innerHTML = '';
    }
}

function renderBooks(books) {
    const grid = document.getElementById('homeBookGrid');
    const empty = document.getElementById('homeEmpty');

    if (!books.length) {
        grid.innerHTML = '';
        empty.hidden = false;
        lucide.createIcons();
        return;
    }

    empty.hidden = true;
    const borrowTarget = currentUser && currentUser.role === 'member'
        ? 'member.html#catalog'
        : 'login.html?role=member';

    grid.innerHTML = books.map(function (book, idx) {
        const isAvailable = book.status === 'available';
        const statusHtml = isAvailable
            ? '<span class="status-pill available"><i data-lucide="check-circle"></i>พร้อมให้ยืม</span>'
            : '<span class="status-pill borrowed"><i data-lucide="clock"></i>ถูกยืมแล้ว</span>';

        const btnHtml = isAvailable
            ? `<a href="${borrowTarget}" class="card-action-btn">ยืมหนังสือ</a>`
            : `<span class="card-action-btn disabled">ไม่ว่าง</span>`;

        return `
            <article class="book-card">
                <div class="book-cover cover-${idx % 4}">
                    <span class="cover-cat">${escapeHtml(book.category_name)}</span>
                    <strong>${escapeHtml(book.title)}</strong>
                </div>
                <div class="book-body">
                    <div class="book-author">ผู้แต่ง: ${escapeHtml(book.author)}</div>
                    <div class="book-isbn">ISBN: ${escapeHtml(book.isbn)}</div>
                    <p class="book-desc">${escapeHtml(book.description || 'ไม่มีคำอธิบายเพิ่มเติม')}</p>
                    <div class="book-footer">
                        ${statusHtml}
                        ${btnHtml}
                    </div>
                </div>
            </article>
        `;
    }).join('');

    lucide.createIcons();
}

document.addEventListener('DOMContentLoaded', async function () {
    initDate();
    lucide.createIcons();
    await checkSession();
    await loadBooks();

    let timer = null;
    document.getElementById('homeSearch').addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(loadBooks, 250);
    });
    document.getElementById('homeCategory').addEventListener('change', loadBooks);
    document.getElementById('homeStatus').addEventListener('change', loadBooks);
});
