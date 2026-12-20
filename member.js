// Bookroom Member Dashboard - เชื่อมต่อ PHP Backend API
let currentMember = null;
let allBooks = [];
let selectedBook = null;
let categoriesLoaded = false;

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatThaiDate(isoDate) {
    if (!isoDate) return '-';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    });
}

function showToast(message, type) {
    const toast = document.getElementById('memberToast');
    toast.textContent = message;
    toast.className = 'member-toast ' + (type === 'error' ? 'error' : 'success');
    toast.hidden = false;
    setTimeout(function () {
        toast.hidden = true;
    }, 4000);
}

async function ensureMemberSession() {
    try {
        const res = await fetch('php/api/me.php');
        const data = await res.json();
        if (!data.success || !data.authenticated || !data.user) {
            window.location.href = 'login.html?role=member';
            return false;
        }
        currentMember = data.user;
        document.getElementById('memberName').textContent = currentMember.fullname;
        document.getElementById('sidebarMemberName').textContent = currentMember.fullname;
        document.getElementById('sidebarMemberEmail').textContent = currentMember.email + ' • ' + (currentMember.phone || '-');
        document.getElementById('memberAvatar').textContent = (currentMember.fullname || 'M').charAt(0).toUpperCase();
        return true;
    } catch (err) {
        window.location.href = 'login.html?role=member';
        return false;
    }
}

async function logoutMember() {
    await fetch('php/api/logout.php', { method: 'POST' });
    window.location.href = 'login.html';
}

async function loadBooks() {
    const search = document.getElementById('bookSearch').value.trim();
    const categoryId = document.getElementById('categoryFilter').value;
    const status = document.getElementById('statusFilter').value;

    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (categoryId && categoryId !== '0') params.set('category_id', categoryId);
    if (status) params.set('status', status);

    try {
        const res = await fetch('php/api/books.php?' + params.toString());
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || 'ไม่สามารถโหลดรายการหนังสือได้');
        }

        if (!categoriesLoaded && Array.isArray(data.categories)) {
            const catSelect = document.getElementById('categoryFilter');
            data.categories.forEach(function (cat) {
                const opt = document.createElement('option');
                opt.value = cat.category_id;
                opt.textContent = cat.name;
                catSelect.appendChild(opt);
            });
            categoriesLoaded = true;
        }

        allBooks = data.books || [];
        renderBooks(allBooks);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderBooks(books) {
    const grid = document.getElementById('bookGrid');
    const empty = document.getElementById('emptyBooks');

    if (!books.length) {
        grid.innerHTML = '';
        empty.hidden = false;
        lucide.createIcons();
        return;
    }

    empty.hidden = true;
    const coverClasses = ['cover-one', 'cover-two', 'cover-three', 'cover-four'];

    grid.innerHTML = books.map(function (book, idx) {
        const isAvailable = book.status === 'available';
        const coverClass = coverClasses[idx % coverClasses.length];
        const statusHtml = isAvailable
            ? '<span class="available"><i data-lucide="check-circle"></i>ว่าง - สามารถยืมได้</span>'
            : '<span class="unavailable"><i data-lucide="clock"></i>ถูกยืมแล้ว</span>';

        const actionBtn = isAvailable
            ? `<button type="button" class="borrow-card-btn" onclick="openBookModal(${book.book_id})">ยืมหนังสือ</button>`
            : `<button type="button" class="borrow-card-btn disabled" onclick="openBookModal(${book.book_id})">ดูสถานะ</button>`;

        return `
            <article class="book-card">
                <div class="book-cover ${coverClass}">
                    <span>${escapeHtml(book.title)}</span>
                    <small>${escapeHtml(book.author)}</small>
                    <span class="cover-decoration">0${(idx + 1)}</span>
                </div>
                <div class="book-details">
                    <span class="book-category">${escapeHtml(book.category_name)}</span>
                    <h3>${escapeHtml(book.title)}</h3>
                    <p>${escapeHtml(book.author)} • ISBN: ${escapeHtml(book.isbn)}</p>
                    <div class="book-card-footer">
                        ${statusHtml}
                        ${actionBtn}
                    </div>
                </div>
            </article>
        `;
    }).join('');

    lucide.createIcons();
}

async function loadHistoryAndLoans() {
    try {
        const res = await fetch('php/api/history.php');
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || 'ไม่สามารถโหลดประวัติการยืมได้');
        }

        document.getElementById('statActive').textContent = String(data.stats.active_count).padStart(2, '0');
        document.getElementById('statReturned').textContent = String(data.stats.returned_count).padStart(2, '0');
        document.getElementById('statDueSoon').textContent = String(data.stats.due_soon_count).padStart(2, '0');

        renderActiveLoans(data.active_loans || []);
        renderHistory(data.history || []);
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderActiveLoans(loans) {
    const container = document.getElementById('activeLoansList');
    if (!loans.length) {
        container.innerHTML = '<div class="empty-inline">คุณยังไม่มีหนังสือที่กำลังยืมอยู่ในขณะนี้ เลือกยืมได้จากรายการหนังสือด้านล่าง</div>';
        return;
    }

    const coverClasses = ['cover-one', 'cover-two', 'cover-three', 'cover-four'];
    container.innerHTML = loans.map(function (loan, idx) {
        const daysLeft = Number(loan.days_left);
        let badgeClass = 'normal';
        let badgeLabel = 'กำลังยืม';
        let daysText = 'เหลือ ' + daysLeft + ' วัน';

        if (loan.status === 'overdue' || daysLeft < 0) {
            badgeClass = 'overdue';
            badgeLabel = 'เกินกำหนดคืน';
            daysText = 'เกินกำหนด ' + Math.abs(daysLeft) + ' วัน';
        } else if (daysLeft <= 3) {
            badgeClass = 'due-soon';
            badgeLabel = 'ใกล้ครบกำหนด';
            daysText = daysLeft === 0 ? 'ครบกำหนดวันนี้' : 'เหลือ ' + daysLeft + ' วัน';
        }

        return `
            <div class="borrow-item">
                <div class="borrow-cover ${coverClasses[idx % coverClasses.length]}">
                    <span>${escapeHtml(loan.title)}</span>
                    <small>${escapeHtml(loan.author)}</small>
                </div>

                <div class="borrow-info">
                    <div>
                        <span class="book-category">${escapeHtml(loan.category_name)}</span>
                        <h3>${escapeHtml(loan.title)}</h3>
                        <p>${escapeHtml(loan.author)} • ยืมเมื่อ ${formatThaiDate(loan.borrow_date)}</p>
                    </div>

                    <div class="due-info">
                        <span>กำหนดคืน</span>
                        <strong>${formatThaiDate(loan.due_date)}</strong>
                    </div>
                </div>

                <div class="borrow-status">
                    <span class="status-badge ${badgeClass}">${badgeLabel}</span>
                    <span class="days-left">${daysText}</span>
                    <button type="button" class="return-btn" onclick="returnBook(${loan.loan_id}, '${escapeHtml(loan.title).replace(/'/g, "\\'")}')">
                        <i data-lucide="book-check"></i>
                        คืนหนังสือ
                    </button>
                </div>
            </div>
        `;
    }).join('');

    lucide.createIcons();
}

function renderHistory(records) {
    const container = document.getElementById('historyList');
    if (!records.length) {
        container.innerHTML = '<div class="empty-inline">ยังไม่มีประวัติการยืม-คืนหนังสือ</div>';
        return;
    }

    container.innerHTML = records.map(function (rec) {
        const isReturned = rec.status === 'returned';
        const isOverdue = rec.status === 'overdue';
        const badgeClass = isReturned ? 'normal' : (isOverdue ? 'overdue' : 'due-soon');
        const badgeText = isReturned ? 'คืนแล้ว' : (isOverdue ? 'เกินกำหนด' : 'กำลังยืม');
        const iconName = isReturned ? 'book-check' : 'book-open';
        const subText = isReturned
            ? 'ยืม ' + formatThaiDate(rec.borrow_date) + ' • คืนเมื่อ ' + formatThaiDate(rec.return_date)
            : 'ยืม ' + formatThaiDate(rec.borrow_date) + ' • กำหนดคืน ' + formatThaiDate(rec.due_date);

        return `
            <div class="history-row">
                <div class="history-icon returned-icon">
                    <i data-lucide="${iconName}"></i>
                </div>
                <div class="history-info">
                    <strong>${escapeHtml(rec.title)}</strong>
                    <span>${subText}</span>
                </div>
                <span class="status-badge ${badgeClass}">${badgeText}</span>
            </div>
        `;
    }).join('');

    lucide.createIcons();
}

function openBookModal(bookId) {
    const book = allBooks.find(function (b) { return Number(b.book_id) === Number(bookId); });
    if (!book) return;
    selectedBook = book;

    document.getElementById('modalTitle').textContent = book.title;
    document.getElementById('modalAuthor').textContent = 'ผู้แต่ง: ' + book.author;
    document.getElementById('modalMeta').textContent = 'หมวดหมู่: ' + book.category_name + ' • ISBN: ' + book.isbn;
    document.getElementById('modalDescription').textContent = book.description || 'ไม่มีคำอธิบายเพิ่มเติม';

    const borrowForm = document.getElementById('modalBorrowForm');
    const confirmBtn = document.getElementById('confirmBorrowBtn');
    const noteText = document.getElementById('modalNoteText');

    if (book.status === 'available') {
        borrowForm.hidden = false;
        confirmBtn.disabled = false;
        confirmBtn.textContent = 'ยืนยันการยืมหนังสือ';
        noteText.textContent = 'หนังสือว่างสามารถยืมได้ เมื่อกดยืนยัน ระบบจะบันทึกรายการยืมทันที';
    } else {
        borrowForm.hidden = true;
        confirmBtn.disabled = true;
        confirmBtn.textContent = 'หนังสือถูกยืมแล้ว';
        noteText.textContent = 'หนังสือเล่มนี้ถูกยืมไปแล้ว ไม่สามารถทำรายการยืมซ้ำได้ในขณะนี้';
    }

    document.getElementById('bookModal').classList.add('show');
    lucide.createIcons();
}

function closeBook() {
    document.getElementById('bookModal').classList.remove('show');
    selectedBook = null;
}

async function confirmBorrow() {
    if (!selectedBook) return;
    const days = Number(document.getElementById('borrowDays').value) || 7;
    const btn = document.getElementById('confirmBorrowBtn');
    btn.disabled = true;

    try {
        const res = await fetch('php/api/borrow.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ book_id: selectedBook.book_id, days: days })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
            showToast(data.message || 'ไม่สามารถยืมหนังสือได้', 'error');
            btn.disabled = false;
            return;
        }

        closeBook();
        showToast(data.message || 'ยืมหนังสือสำเร็จ', 'success');
        await Promise.all([loadBooks(), loadHistoryAndLoans()]);
    } catch (err) {
        showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
        btn.disabled = false;
    }
}

async function returnBook(loanId, title) {
    if (!confirm('ยืนยันการคืนหนังสือ "' + title + '" ใช่หรือไม่?')) {
        return;
    }

    try {
        const res = await fetch('php/api/return.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ loan_id: loanId })
        });
        const data = await res.json();

        if (!res.ok || !data.success) {
            showToast(data.message || 'ไม่สามารถคืนหนังสือได้', 'error');
            return;
        }

        showToast(data.message || 'คืนหนังสือเรียบร้อยแล้ว', 'success');
        await Promise.all([loadBooks(), loadHistoryAndLoans()]);
    } catch (err) {
        showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    }
}

document.addEventListener('DOMContentLoaded', async function () {
    lucide.createIcons();

    document.getElementById('currentDate').textContent =
        new Date().toLocaleDateString('th-TH', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });

    const ok = await ensureMemberSession();
    if (!ok) return;

    await Promise.all([loadBooks(), loadHistoryAndLoans()]);

    let timer = null;
    document.getElementById('bookSearch').addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(loadBooks, 250);
    });
    document.getElementById('categoryFilter').addEventListener('change', loadBooks);
    document.getElementById('statusFilter').addEventListener('change', loadBooks);

    document.getElementById('confirmBorrowBtn').addEventListener('click', confirmBorrow);
    document.getElementById('sidebarLogoutBtn').addEventListener('click', function (e) {
        e.preventDefault();
        logoutMember();
    });
    document.getElementById('profileButton').addEventListener('click', logoutMember);
    document.getElementById('mobileLogoutBtn').addEventListener('click', function (e) {
        e.preventDefault();
        logoutMember();
    });

    document.getElementById('bookModal').addEventListener('click', function (e) {
        if (e.target === this) closeBook();
    });
});
