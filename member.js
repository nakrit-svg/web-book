    lucide.createIcons();

    // Current date
    document.getElementById("currentDate").textContent =
        new Date().toLocaleDateString("th-TH", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });


    // Search and category filter
    const searchInput = document.getElementById("bookSearch");
    const categoryFilter = document.getElementById("categoryFilter");
    const bookCards = document.querySelectorAll(".book-card");

    function filterBooks() {

        const keyword = searchInput.value.toLowerCase().trim();
        const category = categoryFilter.value;

        let visibleCount = 0;

        bookCards.forEach(card => {

            const searchData = card.dataset.search.toLowerCase();
            const cardCategory = card.dataset.category;

            const matchSearch = searchData.includes(keyword);
            const matchCategory =
                category === "all" || category === cardCategory;

            if (matchSearch && matchCategory) {
                card.style.display = "";
                visibleCount++;
            } else {
                card.style.display = "none";
            }

        });

        document.getElementById("emptyBooks").hidden =
            visibleCount !== 0;

    }

    searchInput.addEventListener("input", filterBooks);
    categoryFilter.addEventListener("change", filterBooks);


    // Book detail
    function showBook(title, author, description) {

        document.getElementById("modalTitle").textContent = title;
        document.getElementById("modalAuthor").textContent = author;
        document.getElementById("modalDescription").textContent = description;

        document.getElementById("bookModal").classList.add("show");

    }

    function closeBook() {
        document.getElementById("bookModal").classList.remove("show");
    }

    document.getElementById("bookModal").addEventListener("click", function(e) {
        if (e.target === this) closeBook();
    });