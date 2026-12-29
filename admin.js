// Bookroom Admin Dashboard - เชื่อมต่อ PHP Backend API
let adminUser = null;
let adminBooksCache = [];
let adminLoansCache = [];
let quickCoverBookId = null;
let lastPreviewBlobUrl = null;

function escapeHtml(str) {
    return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

function formatThaiDate(dateStr) {
    if (!dateStr) return '-';
    const raw = String(dateStr).split(' ')[0];
    const parts = raw.split('-');
    if (parts.length !== 3) return dateStr;
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return d.toLocaleDateString('th-TH', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
}

function showAdminToast(message, type) {
    const toast = document.getElementById('adminToast');
    toast.textContent = message;
    toast.className = 'admin-toast ' + (type === 'error' ? 'error' : 'success');
    toast.hidden = false;
    setTimeout(function () {
        toast.hidden = true;
    }, 4000);
}

function renderStatusBadge(status) {
    if (status === 'returned') return '<span class="status returned">คืนแล้ว</span>';
    if (status === 'overdue') return '<span class="status overdue">เกินกำหนด</span>';
    return '<span class="status borrowed">กำลังยืม</span>';
}

function switchTab(tabName) {
    document.querySelectorAll('.admin-tab-panel').forEach(function (panel) {
        panel.classList.toggle('active', panel.id === 'tab-' + tabName);
    });
    document.querySelectorAll('.sidebar-menu .menu-item[data-tab], .mobile-bottom-nav .mobile-nav-item[data-tab]').forEach(function (btn) {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    if (tabName === 'overview') loadDashboard();
    if (tabName === 'books') loadAdminBooks();
    if (tabName === 'members') loadAdminMembers();
    if (tabName === 'loans') loadAdminLoans();
}

function openStatTarget(tabName, filterValue) {
    if (tabName === 'books') {
        const bookFilter = document.getElementById('bookStatusFilter');
        if (bookFilter && filterValue) {
            bookFilter.value = filterValue;
        }
        switchTab('books');
        const tableCard = document.getElementById('adminBooksTableCard');
        if (tableCard) {
            setTimeout(function () {
                tableCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }, 80);
        }
        return;
    }

    if (tabName === 'loans') {
        const loanFilter = document.getElementById('loanFilterSelect');
        if (loanFilter && filterValue) {
            loanFilter.value = filterValue;
        }
        switchTab('loans');
    }
}

async function ensureAdminSession() {
    try {
        const res = await fetch('php/api/me.php');
        const data = await res.json();
        if (!data.success || !data.authenticated || !data.user || data.user.role !== 'admin') {
            window.location.href = 'login.html?role=admin';
            return false;
        }
        adminUser = data.user;
        document.getElementById('adminName').textContent = adminUser.fullname;
        document.getElementById('adminHeaderName').textContent = adminUser.fullname;
        document.getElementById('adminAvatar').textContent = (adminUser.fullname || 'A').charAt(0).toUpperCase();
        return true;
    } catch (err) {
        window.location.href = 'login.html?role=admin';
        return false;
    }
}

async function logoutAdmin() {
    await fetch('php/api/logout.php', { method: 'POST' });
    window.location.href = 'login.html?role=admin';
}

async function loadDashboard() {
    try {
        const res = await fetch('php/api/admin_dashboard.php');
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || 'โหลดแดชบอร์ดไม่สำเร็จ');

        document.getElementById('statTotalBooks').textContent = data.stats.total_books;
        document.getElementById('statAvailableBooks').textContent = data.stats.available_books;
        document.getElementById('statBorrowedBooks').textContent = data.stats.borrowed_books;
        document.getElementById('statOverdueLoans').textContent = data.stats.overdue_loans;
        document.getElementById('statTotalMembers').textContent = data.stats.total_members;

        const tbody = document.getElementById('recentLoansBody');
        const loans = data.recent_loans || [];
        if (!loans.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="table-empty">ยังไม่มีรายการยืม-คืน</td></tr>';
        } else {
            const avatarColors = ['avatar-orange', 'avatar-gray', 'avatar-black'];
            tbody.innerHTML = loans.map(function (item, idx) {
                const initial = (item.fullname || 'U').charAt(0).toUpperCase();
                return `
                    <tr>
                        <td>
                            <div class="member-cell">
                                <div class="table-avatar ${avatarColors[idx % avatarColors.length]}">${escapeHtml(initial)}</div>
                                <div>
                                    <strong>${escapeHtml(item.fullname)}</strong>
                                    <span>@${escapeHtml(item.username)}</span>
                                </div>
                            </div>
                        </td>
                        <td>${escapeHtml(item.book_title)}</td>
                        <td>${formatThaiDate(item.borrow_date)}</td>
                        <td>${formatThaiDate(item.due_date)}</td>
                        <td>${renderStatusBadge(item.status)}</td>
                    </tr>
                `;
            }).join('');
        }

        const catContainer = document.getElementById('categoryBreakdown');
        const cats = data.categories || [];
        const total = Math.max(1, Number(data.stats.total_books) || 1);
        const colors = [
            { dot: 'orange', bar: 'orange-progress' },
            { dot: 'black', bar: 'black-progress' },
            { dot: 'gray', bar: 'gray-progress' },
            { dot: 'yellow', bar: 'yellow-progress' }
        ];
        catContainer.innerHTML = cats.map(function (c, idx) {
            const pct = Math.round((Number(c.book_count) / total) * 100);
            const palette = colors[idx % colors.length];
            return `
                <div class="category-item">
                    <div class="category-info">
                        <span class="category-color ${palette.dot}"></span>
                        <span>${escapeHtml(c.name)}</span>
                        <strong>${c.book_count} เล่ม</strong>
                    </div>
                    <div class="progress-bar">
                        <div class="progress ${palette.bar}" style="width: ${pct}%"></div>
                    </div>
                </div>
            `;
        }).join('');

        lucide.createIcons();
    } catch (err) {
        showAdminToast(err.message, 'error');
    }
}

async function loadAdminBooks() {
    try {
        const res = await fetch('php/api/admin_books.php');
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || 'โหลดรายการหนังสือไม่สำเร็จ');

        const catSelect = document.getElementById('bookCategory');
        const currentVal = catSelect.value;
        catSelect.innerHTML = '<option value="">-- เลือกหมวดหมู่ --</option>' +
            (data.categories || []).map(function (c) {
                return `<option value="${c.category_id}">${escapeHtml(c.name)}</option>`;
            }).join('');
        if (currentVal) catSelect.value = currentVal;

        adminBooksCache = data.books || [];
        renderAdminBooksTable();
    } catch (err) {
        showAdminToast(err.message, 'error');
    }
}

function renderAdminBooksTable() {
    const tbody = document.getElementById('adminBooksBody');
    const filterVal = document.getElementById('bookStatusFilter')?.value || 'all';
    const books = adminBooksCache.filter(function (b) {
        return filterVal === 'all' || b.status === filterVal;
    });

    if (!books.length) {
        tbody.innerHTML = '<tr><td colspan="5" class="table-empty">ไม่พบรายการหนังสือตามสถานะที่เลือก</td></tr>';
        return;
    }

    tbody.innerHTML = books.map(function (b) {
        const badge = b.status === 'available'
            ? '<span class="status returned">ว่าง (พร้อมให้ยืม)</span>'
            : '<span class="status borrowed">ถูกยืมแล้ว</span>';
        const delBtn = b.status === 'available'
            ? `<button type="button" class="btn-table-danger" onclick="deleteBook(${b.book_id})">ลบ</button>`
            : '<span class="text-muted-sm">กำลังถูกยืม</span>';
        const thumbHtml = b.cover_image
            ? `<img src="${escapeHtml(b.cover_image)}" alt="${escapeHtml(b.title)}" class="admin-book-thumb" onerror="this.style.display='none'; this.nextElementSibling.style.display='flex';"><div class="admin-book-thumb-fallback" style="display:none;">${escapeHtml((b.title || 'B').charAt(0).toUpperCase())}</div>`
            : `<div class="admin-book-thumb-fallback">${escapeHtml((b.title || 'B').charAt(0).toUpperCase())}</div>`;

        return `
            <tr>
                <td>
                    <div class="admin-book-cell">
                        ${thumbHtml}
                        <div>
                            <strong>${escapeHtml(b.title)}</strong>
                            <div class="sub-text">${escapeHtml(b.author)}</div>
                        </div>
                    </div>
                </td>
                <td><code>${escapeHtml(b.isbn)}</code></td>
                <td>${escapeHtml(b.category_name)}</td>
                <td>${badge}</td>
                <td>
                    <div class="table-actions">
                        <button type="button" class="btn-table-cover" onclick="triggerCoverUpload(${b.book_id})">เปลี่ยนปก</button>
                        ${delBtn}
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function updateCoverPreview(src, isBlob) {
    const box = document.getElementById('bookCoverPreview');
    if (!box) return;
    if (lastPreviewBlobUrl && (!isBlob || lastPreviewBlobUrl !== src)) {
        URL.revokeObjectURL(lastPreviewBlobUrl);
        lastPreviewBlobUrl = null;
    }
    if (isBlob && src) {
        lastPreviewBlobUrl = src;
    }
    if (src) {
        box.innerHTML = `<img src="${escapeHtml(src)}" alt="พรีวิวปกหนังสือ" onerror="updateCoverPreview('')">`;
    } else {
        box.innerHTML = '<i data-lucide="image"></i><span>พรีวิวปก</span>';
        lucide.createIcons();
    }
}

function triggerCoverUpload(bookId) {
    quickCoverBookId = bookId;
    const input = document.getElementById('quickCoverInput');
    if (input) {
        input.value = '';
        input.click();
    }
}

async function handleQuickCoverChange(e) {
    const file = e.target.files && e.target.files[0];
    if (!file || !quickCoverBookId) return;

    const formData = new FormData();
    formData.append('action', 'update_cover');
    formData.append('book_id', String(quickCoverBookId));
    formData.append('cover_file', file);

    try {
        const res = await fetch('php/api/admin_books.php', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            showAdminToast(data.message || 'อัปเดตรูปปกไม่สำเร็จ', 'error');
            return;
        }
        showAdminToast(data.message || 'อัปเดตรูปปกหนังสือเรียบร้อยแล้ว', 'success');
        await loadAdminBooks();
    } catch (err) {
        showAdminToast('เกิดข้อผิดพลาดในการอัปโหลดรูปปก', 'error');
    } finally {
        quickCoverBookId = null;
    }
}

async function handleAddBook(e) {
    e.preventDefault();
    const title = document.getElementById('bookTitle').value.trim();
    const author = document.getElementById('bookAuthor').value.trim();
    const isbn = document.getElementById('bookIsbn').value.trim();
    const categoryId = Number(document.getElementById('bookCategory').value);
    const description = document.getElementById('bookDescription').value.trim();
    const coverFileInput = document.getElementById('bookCoverFile');
    const coverUrl = (document.getElementById('bookCoverUrl')?.value || '').trim();

    if (!title || !author || !isbn || !categoryId) {
        showAdminToast('กรุณากรอกชื่อหนังสือ ผู้แต่ง รหัส ISBN และเลือกหมวดหมู่ให้ครบถ้วน', 'error');
        return;
    }

    const formData = new FormData();
    formData.append('action', 'create');
    formData.append('title', title);
    formData.append('author', author);
    formData.append('isbn', isbn);
    formData.append('category_id', String(categoryId));
    formData.append('description', description);
    if (coverFileInput && coverFileInput.files && coverFileInput.files[0]) {
        formData.append('cover_file', coverFileInput.files[0]);
    } else if (coverUrl) {
        formData.append('cover_image', coverUrl);
    }

    try {
        const res = await fetch('php/api/admin_books.php', {
            method: 'POST',
            body: formData
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            showAdminToast(data.message || 'เพิ่มหนังสือไม่สำเร็จ', 'error');
            return;
        }

        document.getElementById('addBookForm').reset();
        updateCoverPreview('');
        showAdminToast(data.message || 'เพิ่มหนังสือเรียบร้อยแล้ว', 'success');
        await Promise.all([loadAdminBooks(), loadDashboard()]);
    } catch (err) {
        showAdminToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    }
}

async function deleteBook(bookId) {
    const book = adminBooksCache.find(function (b) { return Number(b.book_id) === Number(bookId); });
    const title = book ? book.title : '#' + bookId;
    if (!confirm('ยืนยันการลบหนังสือ "' + title + '" ใช่หรือไม่?')) return;

    try {
        const res = await fetch('php/api/admin_books.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delete', book_id: bookId })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            showAdminToast(data.message || 'ลบหนังสือไม่สำเร็จ', 'error');
            return;
        }
        showAdminToast(data.message || 'ลบหนังสือเรียบร้อยแล้ว', 'success');
        await Promise.all([loadAdminBooks(), loadDashboard()]);
    } catch (err) {
        showAdminToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    }
}

async function loadAdminMembers() {
    try {
        const res = await fetch('php/api/admin_members.php');
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || 'โหลดข้อมูลสมาชิกไม่สำเร็จ');

        const tbody = document.getElementById('adminMembersBody');
        const members = data.members || [];
        if (!members.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="table-empty">ยังไม่มีสมาชิกในระบบ</td></tr>';
            return;
        }

        const avatarColors = ['avatar-orange', 'avatar-gray', 'avatar-black'];
        tbody.innerHTML = members.map(function (m, idx) {
            const initial = (m.fullname || 'M').charAt(0).toUpperCase();
            return `
                <tr>
                    <td>
                        <div class="member-cell">
                            <div class="table-avatar ${avatarColors[idx % avatarColors.length]}">${escapeHtml(initial)}</div>
                            <div>
                                <strong>${escapeHtml(m.fullname)}</strong>
                                <span>ID: #${m.user_id}</span>
                            </div>
                        </div>
                    </td>
                    <td>@${escapeHtml(m.username)}</td>
                    <td>
                        <div>${escapeHtml(m.email)}</div>
                        <div class="sub-text">${escapeHtml(m.phone || '-')}</div>
                    </td>
                    <td><strong>${m.active_loans}</strong> เล่ม</td>
                    <td>${m.total_loans} ครั้ง</td>
                    <td>${formatThaiDate(m.created_at)}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        showAdminToast(err.message, 'error');
    }
}

async function loadAdminLoans() {
    const filter = document.getElementById('loanFilterSelect').value || 'active';
    try {
        const res = await fetch('php/api/admin_loans.php?filter=' + encodeURIComponent(filter));
        const data = await res.json();
        if (!res.ok || !data.success) throw new Error(data.message || 'โหลดรายการหนังสือที่ถูกยืมไม่สำเร็จ');

        const tbody = document.getElementById('adminLoansBody');
        const loans = data.loans || [];
        adminLoansCache = loans;
        if (!loans.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="table-empty">ไม่พบรายการหนังสือตามเงื่อนไขที่เลือก</td></tr>';
            return;
        }

        tbody.innerHTML = loans.map(function (loan) {
            const actionHtml = loan.status === 'returned'
                ? `<span class="text-muted-sm">คืนเมื่อ ${formatThaiDate(loan.return_date)}</span>`
                : `<button type="button" class="btn-table-return" onclick="adminReturnBook(${loan.loan_id})">รับคืนหนังสือ</button>`;

            return `
                <tr>
                    <td>
                        <strong>${escapeHtml(loan.fullname)}</strong>
                        <div class="sub-text">@${escapeHtml(loan.username)} • ${escapeHtml(loan.phone || '-')}</div>
                    </td>
                    <td>
                        <strong>${escapeHtml(loan.book_title)}</strong>
                        <div class="sub-text">${escapeHtml(loan.author)} (${escapeHtml(loan.category_name)})</div>
                    </td>
                    <td>${formatThaiDate(loan.borrow_date)}</td>
                    <td>${formatThaiDate(loan.due_date)}</td>
                    <td>${renderStatusBadge(loan.status)}</td>
                    <td>${actionHtml}</td>
                </tr>
            `;
        }).join('');
    } catch (err) {
        showAdminToast(err.message, 'error');
    }
}

async function adminReturnBook(loanId) {
    const loan = adminLoansCache.find(function (l) { return Number(l.loan_id) === Number(loanId); });
    const title = loan ? loan.book_title : '#' + loanId;
    if (!confirm('ยืนยันรับคืนหนังสือ "' + title + '" ใช่หรือไม่?')) return;

    try {
        const res = await fetch('php/api/return.php', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ loan_id: loanId })
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
            showAdminToast(data.message || 'ไม่สามารถบันทึกการคืนหนังสือได้', 'error');
            return;
        }
        showAdminToast(data.message || 'รับคืนหนังสือเรียบร้อยแล้ว', 'success');
        await Promise.all([loadAdminLoans(), loadDashboard()]);
    } catch (err) {
        showAdminToast('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    }
}

document.addEventListener('DOMContentLoaded', async function () {
    lucide.createIcons();

    const dateEl = document.getElementById('current-date');
    if (dateEl) {
        dateEl.textContent = new Date().toLocaleDateString('th-TH', {
            day: '2-digit',
            month: 'short',
            year: 'numeric'
        });
    }

    const ok = await ensureAdminSession();
    if (!ok) return;

    document.querySelectorAll('.sidebar-menu .menu-item[data-tab], .mobile-bottom-nav .mobile-nav-item[data-tab]').forEach(function (btn) {
        btn.addEventListener('click', function () {
            switchTab(btn.dataset.tab);
        });
    });

    document.getElementById('addBookForm').addEventListener('submit', handleAddBook);
    document.getElementById('loanFilterSelect').addEventListener('change', loadAdminLoans);

    const bookStatusFilter = document.getElementById('bookStatusFilter');
    if (bookStatusFilter) {
        bookStatusFilter.addEventListener('change', renderAdminBooksTable);
    }

    const bookCoverFile = document.getElementById('bookCoverFile');
    if (bookCoverFile) {
        bookCoverFile.addEventListener('change', function () {
            if (this.files && this.files[0]) {
                updateCoverPreview(URL.createObjectURL(this.files[0]), true);
            } else {
                updateCoverPreview('');
            }
        });
    }

    const bookCoverUrl = document.getElementById('bookCoverUrl');
    if (bookCoverUrl) {
        bookCoverUrl.addEventListener('input', function () {
            if (!bookCoverFile || !bookCoverFile.files || !bookCoverFile.files.length) {
                updateCoverPreview(this.value.trim());
            }
        });
    }

    const quickCoverInput = document.getElementById('quickCoverInput');
    if (quickCoverInput) {
        quickCoverInput.addEventListener('change', handleQuickCoverChange);
    }

    document.querySelectorAll('.stat-card.clickable-stat').forEach(function (card) {
        card.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                card.click();
            }
        });
    });

    document.getElementById('adminLogoutBtn').addEventListener('click', function (e) {
        e.preventDefault();
        logoutAdmin();
    });
    document.getElementById('mobileAdminLogout').addEventListener('click', logoutAdmin);

    await loadDashboard();
});
