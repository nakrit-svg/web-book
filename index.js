    // Initialize Icons
    lucide.createIcons();

    // Current Date
    const dateElement = document.getElementById("current-date");

    const today = new Date();

    dateElement.textContent = today.toLocaleDateString("th-TH", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });