// Bookroom Member Multi-Page Controller (borrow | return | history | profile)
let currentMember = null;
let allBooks = [];
let allHistory = [];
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
    const raw = String(isoDate).split(' ')[0];
    const parts = raw.split('-');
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
    if (!toast) return;
    toast.textContent = message;
    toast.className = 'member-toast ' + (type === 'error' ? 'error' : 'success');
    toast.hidden = false;
    setTimeout(function () {
        toast.hidden = true;
    }, 4000);
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

function applySidebarUser(user) {
    setText('memberName', user.fullname);
    setText('sidebarMemberName', user.fullname);
    setText('sidebarMemberEmail', (user.email || '-') + ' • ' + (user.phone || '-'));
    setText('memberAvatar', (user.fullname || 'M').charAt(0).toUpperCase());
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
        applySidebarUser(currentMember);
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

/* =========================================
   PAGE 1: BORROW / CATALOG (member.html)
========================================= */

async function loadBooks() {
    const searchEl = document.getElementById('bookSearch');
    const catEl = document.getElementById('categoryFilter');
    const statusEl = document.getElementById('statusFilter');
    if (!searchEl || !catEl || !statusEl) return;

    const params = new URLSearchParams();
    if (searchEl.value.trim()) params.set('search', searchEl.value.trim());
    if (catEl.value && catEl.value !== '0') params.set('category_id', catEl.value);
    if (statusEl.value) params.set('status', statusEl.value);

    try {
        const res = await fetch('php/api/books.php?' + params.toString());
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || 'ไม่สามารถโหลดรายการหนังสือได้');
        }

        if (!categoriesLoaded && Array.isArray(data.categories)) {
            data.categories.forEach(function (cat) {
                const opt = document.createElement('option');
                opt.value = cat.category_id;
                opt.textContent = cat.name;
                catEl.appendChild(opt);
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
    if (!grid || !empty) return;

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
            ? `<button type="button" class="borrow-card-btn" onclick="event.stopPropagation(); openBookModal(${book.book_id}, ${idx})">ยืมหนังสือ</button>`
            : `<button type="button" class="borrow-card-btn disabled" onclick="event.stopPropagation(); openBookModal(${book.book_id}, ${idx})">ดูรายละเอียด</button>`;

        const coverContent = book.cover_image
            ? `<img src="${escapeHtml(book.cover_image)}" alt="${escapeHtml(book.title)}" class="cover-photo-img" onerror="this.parentElement.classList.remove('has-cover-img'); this.remove();">`
            : '';

        return `
            <article class="book-card" onclick="openBookModal(${book.book_id}, ${idx})" role="button" tabindex="0" title="คลิกเพื่อดูรายละเอียดและเนื้อหาของหนังสือ">
                <div class="book-cover ${coverClass} ${book.cover_image ? 'has-cover-img' : ''}">
                    ${coverContent}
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

function openBookModal(bookId, coverIdx) {
    const idx = typeof coverIdx === 'number'
        ? coverIdx
        : allBooks.findIndex(function (b) { return Number(b.book_id) === Number(bookId); });
    const book = allBooks.find(function (b) { return Number(b.book_id) === Number(bookId); });
    if (!book) return;
    selectedBook = book;

    const coverClasses = ['cover-one', 'cover-two', 'cover-three', 'cover-four'];
    const coverEl = document.getElementById('modalCover');
    if (coverEl) {
        const cls = 'modal-mini-cover ' + coverClasses[Math.max(0, idx) % coverClasses.length];
        if (book.cover_image) {
            coverEl.className = cls + ' has-cover-img';
            coverEl.innerHTML = `<img src="${escapeHtml(book.cover_image)}" alt="${escapeHtml(book.title)}" class="cover-photo-img" onerror="this.parentElement.classList.remove('has-cover-img'); this.remove();"><span id="modalCoverTitle">${escapeHtml(book.title)}</span><small id="modalCoverAuthor">${escapeHtml(book.author)}</small>`;
        } else {
            coverEl.className = cls;
            coverEl.innerHTML = `<span id="modalCoverTitle">${escapeHtml(book.title)}</span><small id="modalCoverAuthor">${escapeHtml(book.author)}</small>`;
        }
    }

    setText('modalTitle', book.title);
    setText('modalAuthor', 'ผู้แต่ง: ' + book.author);
    setText('modalCategory', book.category_name);
    setText('modalCategoryText', book.category_name);
    setText('modalIsbn', book.isbn || '-');
    setText('modalDescription', book.description || 'ยังไม่มีรายละเอียดหรือเนื้อหาโดยย่อสำหรับหนังสือเล่มนี้');

    const isAvailable = book.status === 'available';
    const statusBadge = document.getElementById('modalStatusBadge');
    if (statusBadge) {
        statusBadge.textContent = isAvailable ? 'ว่าง - สามารถยืมได้' : 'ถูกยืมแล้ว';
        statusBadge.className = 'modal-status-badge ' + (isAvailable ? 'available' : 'borrowed');
    }
    setText('modalStatusText', isAvailable ? 'ว่าง (พร้อมให้ยืม)' : 'ถูกยืมแล้ว');

    const borrowForm = document.getElementById('modalBorrowForm');
    const confirmBtn = document.getElementById('confirmBorrowBtn');
    const noteText = document.getElementById('modalNoteText');

    if (isAvailable) {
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
    const modal = document.getElementById('bookModal');
    if (modal) modal.classList.remove('show');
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
        await Promise.all([loadBooks(), loadHistoryAndStats()]);
    } catch (err) {
        showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
        btn.disabled = false;
    }
}

/* =========================================
   PAGE 2 & 3: RETURN & HISTORY
========================================= */

async function loadHistoryAndStats() {
    try {
        const res = await fetch('php/api/history.php');
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || 'ไม่สามารถโหลดข้อมูลการยืม-คืนได้');
        }

        setText('statActive', String(data.stats.active_count).padStart(2, '0'));
        setText('statReturned', String(data.stats.returned_count).padStart(2, '0'));
        setText('statDueSoon', String(data.stats.due_soon_count).padStart(2, '0'));

        allHistory = data.history || [];
        setText('statTotalHistory', String(allHistory.length).padStart(2, '0'));

        if (document.getElementById('activeLoansList')) {
            renderActiveLoans(data.active_loans || []);
        }
        if (document.getElementById('historyList')) {
            filterAndRenderHistory();
        }
    } catch (err) {
        showToast(err.message, 'error');
    }
}

function renderActiveLoans(loans) {
    const container = document.getElementById('activeLoansList');
    if (!container) return;

    if (!loans.length) {
        container.innerHTML = `
            <div class="empty-inline">
                <p style="margin-bottom: 12px;">คุณยังไม่มีหนังสือที่กำลังยืมอยู่ในขณะนี้</p>
                <a href="member.html" class="borrow-card-btn" style="text-decoration:none; display:inline-block;">ไปเลือกยืมหนังสือ</a>
            </div>
        `;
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

        const borrowCoverImg = loan.cover_image
            ? `<img src="${escapeHtml(loan.cover_image)}" alt="${escapeHtml(loan.title)}" class="cover-photo-img" onerror="this.parentElement.classList.remove('has-cover-img'); this.remove();">`
            : '';

        return `
            <div class="borrow-item">
                <div class="borrow-cover ${coverClasses[idx % coverClasses.length]} ${loan.cover_image ? 'has-cover-img' : ''}">
                    ${borrowCoverImg}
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
                    <button type="button" class="return-btn" onclick="returnBook(${loan.loan_id})">
                        <i data-lucide="book-check"></i>
                        คืนหนังสือ
                    </button>
                </div>
            </div>
        `;
    }).join('');

    lucide.createIcons();
}

async function returnBook(loanId) {
    const loan = allHistory.find(function (r) { return Number(r.loan_id) === Number(loanId); });
    const title = loan ? loan.title : '#' + loanId;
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
        await loadHistoryAndStats();
    } catch (err) {
        showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    }
}

function filterAndRenderHistory() {
    const searchVal = (document.getElementById('historySearch')?.value || '').toLowerCase().trim();
    const statusVal = document.getElementById('historyStatusFilter')?.value || 'all';

    const filtered = allHistory.filter(function (rec) {
        const matchStatus = statusVal === 'all' || rec.status === statusVal;
        const text = (rec.title + ' ' + rec.author + ' ' + rec.category_name).toLowerCase();
        const matchSearch = !searchVal || text.includes(searchVal);
        return matchStatus && matchSearch;
    });

    renderHistory(filtered);
}

function renderHistory(records) {
    const container = document.getElementById('historyList');
    if (!container) return;

    if (!records.length) {
        container.innerHTML = '<div class="empty-inline">ไม่พบรายการประวัติการยืม-คืนตามเงื่อนไขที่เลือก</div>';
        return;
    }

    container.innerHTML = records.map(function (rec) {
        const isReturned = rec.status === 'returned';
        const isOverdue = rec.status === 'overdue';
        const badgeClass = isReturned ? 'normal' : (isOverdue ? 'overdue' : 'due-soon');
        const badgeText = isReturned ? 'คืนแล้ว' : (isOverdue ? 'เกินกำหนด' : 'กำลังยืม');
        const iconName = isReturned ? 'book-check' : 'book-open';
        const subText = isReturned
            ? 'ผู้แต่ง: ' + escapeHtml(rec.author) + ' • ยืม ' + formatThaiDate(rec.borrow_date) + ' • คืนเมื่อ ' + formatThaiDate(rec.return_date)
            : 'ผู้แต่ง: ' + escapeHtml(rec.author) + ' • ยืม ' + formatThaiDate(rec.borrow_date) + ' • กำหนดคืน ' + formatThaiDate(rec.due_date);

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

/* =========================================
   PAGE 4: PROFILE (member-profile.html)
========================================= */

async function loadProfilePage() {
    try {
        const res = await fetch('php/api/profile.php');
        const data = await res.json();
        if (!res.ok || !data.success) {
            throw new Error(data.message || 'ไม่สามารถโหลดข้อมูลโปรไฟล์ได้');
        }

        const p = data.profile;
        const s = data.stats;

        setText('profileAvatarLg', (p.fullname || 'M').charAt(0).toUpperCase());
        setText('profileDisplayName', p.fullname);
        setText('profileUsername', '@' + p.username);
        setText('profileUserId', String(p.user_id));
        setText('profileJoinedDate', formatThaiDate(p.created_at));
        setText('profileRoleBadge', p.role === 'admin' ? 'ผู้ดูแลระบบ' : 'สมาชิก Bookroom');

        setText('profileStatActive', String(s.active_count));
        setText('profileStatReturned', String(s.returned_count));
        setText('profileStatTotal', String(s.total_loans));

        const uInput = document.getElementById('profUsername');
        const fInput = document.getElementById('profFullname');
        const eInput = document.getElementById('profEmail');
        const pInput = document.getElementById('profPhone');

        if (uInput) uInput.value = p.username;
        if (fInput) fInput.value = p.fullname;
        if (eInput) eInput.value = p.email;
        if (pInput) pInput.value = p.phone || '';

        applySidebarUser(p);
        lucide.createIcons();
    } catch (err) {
        showToast(err.message, 'error');
    }
}

async function handleSaveProfile(e) {
    e.preventDefault();
    const fullname = document.getElementById('profFullname').value.trim();
    const email = document.getElementById('profEmail').value.trim();
    const phone = document.getElementById('profPhone').value.trim();

    if (!fullname || !email || !phone) {
        showToast('กรุณากรอกชื่อ-นามสกุล อีเมล และเบอร์โทรศัพท์ให้ครบถ้วน', 'error');
        return;
    }

    const btn = document.getElementById('saveProfileBtn');
    btn.disabled = true;

    try {
        const res = await fetch('php/api/profile.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'update_profile',
                fullname: fullname,
                email: email,
                phone: phone
            })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            showToast(data.message || 'ไม่สามารถบันทึกข้อมูลส่วนตัวได้', 'error');
            btn.disabled = false;
            return;
        }

        showToast(data.message || 'บันทึกข้อมูลส่วนตัวเรียบร้อยแล้ว', 'success');
        await loadProfilePage();
    } catch (err) {
        showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
        btn.disabled = false;
    }
}

async function handleChangePassword(e) {
    e.preventDefault();
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmNewPassword = document.getElementById('confirmNewPassword').value;

    if (!currentPassword || !newPassword || !confirmNewPassword) {
        showToast('กรุณากรอกข้อมูลรหัสผ่านให้ครบทุกช่อง', 'error');
        return;
    }

    if (newPassword.length < 8) {
        showToast('รหัสผ่านใหม่ต้องมีอย่างน้อย 8 ตัวอักษร', 'error');
        return;
    }

    if (newPassword !== confirmNewPassword) {
        showToast('รหัสผ่านใหม่และการยืนยันรหัสผ่านไม่ตรงกัน', 'error');
        return;
    }

    const btn = document.getElementById('savePasswordBtn');
    btn.disabled = true;

    try {
        const res = await fetch('php/api/profile.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                action: 'change_password',
                current_password: currentPassword,
                new_password: newPassword,
                confirm_password: confirmNewPassword
            })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            showToast(data.message || 'ไม่สามารถเปลี่ยนรหัสผ่านได้', 'error');
            btn.disabled = false;
            return;
        }

        document.getElementById('changePasswordForm').reset();
        showToast(data.message || 'เปลี่ยนรหัสผ่านเรียบร้อยแล้ว', 'success');
    } catch (err) {
        showToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
        btn.disabled = false;
    }
}

/* =========================================
   BOOTSTRAP
========================================= */

document.addEventListener('DOMContentLoaded', async function () {
    lucide.createIcons();

    setText('currentDate', new Date().toLocaleDateString('th-TH', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    }));

    const ok = await ensureMemberSession();
    if (!ok) return;

    const sidebarLogout = document.getElementById('sidebarLogoutBtn');
    if (sidebarLogout) {
        sidebarLogout.addEventListener('click', function (e) {
            e.preventDefault();
            logoutMember();
        });
    }

    const mobileLogout = document.getElementById('mobileLogoutBtn');
    if (mobileLogout) {
        mobileLogout.addEventListener('click', function (e) {
            e.preventDefault();
            logoutMember();
        });
    }

    const page = document.body.dataset.page || 'borrow';

    if (page === 'borrow') {
        await Promise.all([loadBooks(), loadHistoryAndStats()]);

        let timer = null;
        document.getElementById('bookSearch').addEventListener('input', function () {
            clearTimeout(timer);
            timer = setTimeout(loadBooks, 250);
        });
        document.getElementById('categoryFilter').addEventListener('change', loadBooks);
        document.getElementById('statusFilter').addEventListener('change', loadBooks);
        document.getElementById('confirmBorrowBtn').addEventListener('click', confirmBorrow);
        document.getElementById('bookModal').addEventListener('click', function (e) {
            if (e.target === this) closeBook();
        });
        document.addEventListener('keydown', function (e) {
            if (e.key === 'Escape') closeBook();
        });
    } else if (page === 'return') {
        await loadHistoryAndStats();
    } else if (page === 'history') {
        await loadHistoryAndStats();
        document.getElementById('historySearch').addEventListener('input', filterAndRenderHistory);
        document.getElementById('historyStatusFilter').addEventListener('change', filterAndRenderHistory);
    } else if (page === 'profile') {
        await loadProfilePage();
        document.getElementById('profileInfoForm').addEventListener('submit', handleSaveProfile);
        document.getElementById('changePasswordForm').addEventListener('submit', handleChangePassword);
    }
});
