const STORAGE_KEY = "lms_data_v1";
const SESSION_KEY = "lms_session_v1";
const DAY_MS = 24 * 60 * 60 * 1000;

const defaultData = {
  books: [
    { id: "B101", title: "Atomic Habits", author: "James Clear", copiesTotal: 5, copiesAvailable: 3 },
    { id: "B102", title: "Clean Code", author: "Robert C. Martin", copiesTotal: 4, copiesAvailable: 2 },
    { id: "B103", title: "Deep Work", author: "Cal Newport", copiesTotal: 3, copiesAvailable: 3 }
  ],
  members: [
    { id: "U001", name: "Aarav Mehta", email: "aarav@example.com", borrowHistory: [] },
    { id: "U002", name: "Siya Patel", email: "siya@example.com", borrowHistory: [] }
  ],
  issues: [
    { id: "I1", bookId: "B101", userId: "U001", issueDate: "2026-04-14", dueDate: "2026-04-21", returnDate: null, status: "issued" },
    { id: "I2", bookId: "B102", userId: "U002", issueDate: "2026-04-17", dueDate: "2026-04-25", returnDate: null, status: "issued" }
  ],
  notices: [{ id: "N1", message: "Library open till 8 PM this week.", createdAt: "2026-04-20T10:00:00.000Z" }],
  finePerDay: 10,
  readState: { librarianSeenAt: "", userSeenAt: {} }
};

const state = {
  role: "librarian",
  page: "dashboard",
  activeUserId: "U001",
  data: loadData(),
  session: loadSession(),
  isLoading: true
};

const sidebarMap = {
  librarian: [
    { key: "dashboard", label: "Dashboard", icon: "fa-chart-line" },
    { key: "books", label: "Manage Books", icon: "fa-book" },
    { key: "issues", label: "Issue & Return", icon: "fa-arrow-right-arrow-left" },
    { key: "members", label: "Manage Members", icon: "fa-users" },
    { key: "notifications", label: "Notifications", icon: "fa-bell" }
  ],
  user: [
    { key: "dashboard", label: "Dashboard", icon: "fa-house" },
    { key: "search", label: "Search Books", icon: "fa-magnifying-glass" },
    { key: "borrowed", label: "Borrowed Books", icon: "fa-book-open" },
    { key: "notifications", label: "Notifications", icon: "fa-bell" },
    { key: "profile", label: "Profile", icon: "fa-id-card" }
  ]
};

const pageMeta = {
  dashboard: ["Dashboard", "Overview and activity"],
  books: ["Manage Books", "Add, remove, and monitor inventory"],
  issues: ["Issue & Return", "Track due dates and book status"],
  members: ["Manage Members", "Find and maintain user records"],
  notifications: ["Notifications", "Library notices and announcements"],
  search: ["Search Books", "Find books by title or author"],
  borrowed: ["Borrowed Books", "Current issues, due dates, and fines"],
  profile: ["Profile", "Member details and borrow history"]
};

const authScreen = document.getElementById("authScreen");
const appShell = document.querySelector(".app-shell");
const loginForm = document.getElementById("loginForm");
const loginRole = document.getElementById("loginRole");
const loginMemberId = document.getElementById("loginMemberId");
const memberLoginWrap = document.getElementById("memberLoginWrap");
const loginError = document.getElementById("loginError");

const appRoot = document.getElementById("appRoot");
const sidebarNav = document.getElementById("sidebarNav");
const sessionLabel = document.getElementById("sessionLabel");
const pageTitle = document.getElementById("pageTitle");
const pageSubtitle = document.getElementById("pageSubtitle");
const notificationBtn = document.getElementById("notificationBtn");
const notifCount = document.getElementById("notifCount");
const logoutBtn = document.getElementById("logoutBtn");

const modalOverlay = document.getElementById("modalOverlay");
const modalTitle = document.getElementById("modalTitle");
const modalForm = document.getElementById("modalForm");
const closeModalBtn = document.getElementById("closeModalBtn");

loginRole.addEventListener("change", () => toggleMemberLogin(loginRole.value === "user"));
loginForm.addEventListener("submit", onLogin);
notificationBtn.addEventListener("click", () => {
  state.page = "notifications";
  markNoticesAsRead();
  render();
});
logoutBtn.addEventListener("click", logout);
closeModalBtn.addEventListener("click", closeModal);
modalOverlay.addEventListener("click", (e) => {
  if (e.target === modalOverlay) closeModal();
});

setTimeout(() => {
  state.isLoading = false;
  hydrateMemberLoginList();
  if (state.session?.isAuthenticated) {
    state.role = state.session.role;
    state.activeUserId = state.session.userId || state.data.members[0]?.id || "";
    state.page = "dashboard";
    showApp();
    render();
  } else {
    showLogin();
  }
}, 650);

function loadData() {
  const saved = localStorage.getItem(STORAGE_KEY);
  if (!saved) return structuredClone(defaultData);
  try {
    const parsed = JSON.parse(saved);
    parsed.readState = parsed.readState || { librarianSeenAt: "", userSeenAt: {} };
    return parsed;
  } catch {
    return structuredClone(defaultData);
  }
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.data));
}

function loadSession() {
  const saved = localStorage.getItem(SESSION_KEY);
  if (!saved) return { isAuthenticated: false, role: "", userId: "" };
  try {
    return JSON.parse(saved);
  } catch {
    return { isAuthenticated: false, role: "", userId: "" };
  }
}

function saveSession() {
  localStorage.setItem(SESSION_KEY, JSON.stringify(state.session));
}

function hydrateMemberLoginList() {
  loginMemberId.innerHTML = state.data.members.map((m) => `<option value="${m.id}">${m.name} (${m.id})</option>`).join("");
}

function toggleMemberLogin(show) {
  memberLoginWrap.classList.toggle("hidden", !show);
}

function onLogin(e) {
  e.preventDefault();
  const formData = Object.fromEntries(new FormData(loginForm).entries());
  const role = formData.role;
  const password = (formData.password || "").trim();

  if (role === "librarian") {
    if (password !== "admin123") return showLoginError("Invalid librarian password.");
    state.session = { isAuthenticated: true, role: "librarian", userId: "" };
    state.role = "librarian";
  } else {
    if (password !== "user123") return showLoginError("Invalid member password.");
    const member = state.data.members.find((m) => m.id === formData.memberId);
    if (!member) return showLoginError("Please select a valid member.");
    state.session = { isAuthenticated: true, role: "user", userId: member.id };
    state.role = "user";
    state.activeUserId = member.id;
  }

  saveSession();
  state.page = "dashboard";
  loginForm.reset();
  loginRole.value = state.role;
  toggleMemberLogin(state.role === "user");
  loginError.textContent = "";
  showApp();
  render();
}

function showLoginError(message) {
  loginError.textContent = message;
}

function logout() {
  state.session = { isAuthenticated: false, role: "", userId: "" };
  saveSession();
  showLogin();
}

function showLogin() {
  authScreen.style.display = "grid";
  appShell.style.display = "none";
  hydrateMemberLoginList();
  loginRole.value = "librarian";
  toggleMemberLogin(false);
  loginError.textContent = "";
}

function showApp() {
  authScreen.style.display = "none";
  appShell.style.display = "grid";
}

function render() {
  renderSidebar();
  renderTopbar();
  renderPage();
}

function renderSidebar() {
  const menu = sidebarMap[state.role];
  sidebarNav.innerHTML = menu.map((item) => `
    <button class="nav-btn ${state.page === item.key ? "active" : ""}" data-page="${item.key}">
      <i class="fa-solid ${item.icon}"></i> ${item.label}
    </button>
  `).join("");
  sidebarNav.querySelectorAll(".nav-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.page = btn.dataset.page;
      if (state.page === "notifications") markNoticesAsRead();
      render();
    });
  });
}

function renderTopbar() {
  const [title, subtitle] = pageMeta[state.page] || ["Library", "Management"];
  pageTitle.textContent = title;
  pageSubtitle.textContent = subtitle;
  const user = getActiveUser();
  sessionLabel.textContent = state.role === "librarian" ? "Librarian" : `${user?.name || "Member"} (${user?.id || ""})`;
  notifCount.textContent = String(getUnreadCount());
}

function renderPage() {
  if (state.isLoading) {
    appRoot.innerHTML = document.getElementById("loadingTemplate").innerHTML;
    return;
  }
  switch (state.page) {
    case "dashboard": return renderDashboard();
    case "books": return renderManageBooks();
    case "issues": return renderIssues();
    case "members": return renderMembers();
    case "notifications": return renderNotifications();
    case "search": return renderSearchBooks();
    case "borrowed": return renderBorrowedBooks();
    case "profile": return renderProfile();
    default: return renderDashboard();
  }
}

function renderDashboard() {
  if (state.role === "librarian") {
    const totalBooks = state.data.books.reduce((sum, b) => sum + b.copiesTotal, 0);
    const issued = state.data.issues.filter((i) => i.status === "issued").length;
    const overdue = state.data.issues.filter((i) => i.status === "issued" && isOverdue(i.dueDate)).length;
    appRoot.innerHTML = `
      <div class="grid-4">
        ${statCard("Total Books", totalBooks)}
        ${statCard("Members", state.data.members.length)}
        ${statCard("Issued Books", issued)}
        ${statCard("Overdue Books", overdue)}
      </div>
      <div class="section-card card">
        <div class="section-head"><h3>Recent Issues</h3></div>
        ${issuesTable(state.data.issues.slice(-5).reverse())}
      </div>
    `;
    bindReturnButtons();
    return;
  }

  const user = getActiveUser();
  const borrowed = getUserActiveIssues(user?.id);
  const fine = borrowed.reduce((sum, i) => sum + calculateFine(i.dueDate), 0);
  appRoot.innerHTML = `
    <div class="grid-4">
      ${statCard("Borrowed Books", borrowed.length)}
      ${statCard("Total Fine", "Rs " + fine)}
      ${statCard("Notices", state.data.notices.length)}
      ${statCard("History", user?.borrowHistory?.length || 0)}
    </div>
    <div class="section-card card">
      <div class="section-head"><h3>Welcome ${user?.name || "User"}</h3></div>
      <p style="margin-top:0;color:var(--muted)">Track your books, due dates, and notices from here.</p>
    </div>
  `;
}

function renderManageBooks() {
  appRoot.innerHTML = `
    <div class="section-card card">
      <div class="section-head">
        <h3>Books Inventory</h3>
        <div class="actions">
          <input id="bookSearchInput" placeholder="Search title / author..." />
          <button class="btn btn-primary" id="addBookBtn">Add Book</button>
        </div>
      </div>
      <div id="booksTableWrap"></div>
    </div>
  `;
  document.getElementById("addBookBtn").addEventListener("click", openAddBookModal);
  document.getElementById("bookSearchInput").addEventListener("input", (e) => renderBooksTable(e.target.value));
  renderBooksTable("");
}

function renderBooksTable(query) {
  const q = query.toLowerCase();
  const filtered = state.data.books.filter((b) => `${b.title} ${b.author}`.toLowerCase().includes(q));
  const wrap = document.getElementById("booksTableWrap");
  if (!filtered.length) return void (wrap.innerHTML = `<div class="empty-state">No books found.</div>`);
  wrap.innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Title</th><th>Author</th><th>Availability</th><th>Status</th><th>Action</th></tr></thead>
      <tbody>${filtered.map((b) => `
        <tr>
          <td>${b.id}</td><td>${b.title}</td><td>${b.author}</td>
          <td>${b.copiesAvailable}/${b.copiesTotal}</td>
          <td>${statusTag(b.copiesAvailable > 0 ? "Available" : "Issued", b.copiesAvailable > 0 ? "green" : "red")}</td>
          <td><button class="btn btn-danger remove-book" data-id="${b.id}">Remove</button></td>
        </tr>`).join("")}
      </tbody>
    </table>
  `;
  wrap.querySelectorAll(".remove-book").forEach((btn) => btn.addEventListener("click", () => removeBook(btn.dataset.id)));
}

function renderIssues() {
  appRoot.innerHTML = `
    <div class="section-card card">
      <div class="section-head">
        <h3>Issue and Return</h3>
        <div class="actions"><button class="btn btn-primary" id="issueBookBtn">Issue Book</button></div>
      </div>
      ${issuesTable(state.data.issues.slice().reverse())}
    </div>
  `;
  document.getElementById("issueBookBtn").addEventListener("click", openIssueModal);
  bindReturnButtons();
}

function issuesTable(issues) {
  if (!issues.length) return `<div class="empty-state">No issue records yet.</div>`;
  return `
    <table>
      <thead><tr><th>Book</th><th>User</th><th>Issue Date</th><th>Due Date</th><th>Status</th><th>Fine</th><th>Action</th></tr></thead>
      <tbody>${issues.map((i) => {
        const dueSoon = !isOverdue(i.dueDate) && daysUntil(i.dueDate) <= 2;
        const status = i.status === "returned" ? ["Returned", "green"] : isOverdue(i.dueDate) ? ["Overdue", "red"] : dueSoon ? ["Due Soon", "yellow"] : ["Issued", "green"];
        return `<tr>
          <td>${bookName(i.bookId)}</td><td>${memberName(i.userId)}</td><td>${i.issueDate}</td><td>${i.dueDate}</td>
          <td>${statusTag(status[0], status[1])}</td><td>Rs ${calculateFine(i.dueDate, i.status)}</td>
          <td>${i.status === "issued" ? `<button class="btn btn-secondary return-btn" data-id="${i.id}">Return</button>` : "-"}</td>
        </tr>`;
      }).join("")}</tbody>
    </table>
  `;
}

function renderMembers() {
  appRoot.innerHTML = `
    <div class="section-card card">
      <div class="section-head">
        <h3>Members</h3>
        <div class="actions">
          <input id="memberSearchInput" placeholder="Search by ID..." />
          <button class="btn btn-primary" id="addMemberBtn">Add User</button>
        </div>
      </div>
      <div id="membersTableWrap"></div>
    </div>
  `;
  document.getElementById("addMemberBtn").addEventListener("click", openAddMemberModal);
  document.getElementById("memberSearchInput").addEventListener("input", (e) => renderMembersTable(e.target.value));
  renderMembersTable("");
}

function renderMembersTable(query) {
  const q = query.toLowerCase();
  const filtered = state.data.members.filter((m) => `${m.id} ${m.name}`.toLowerCase().includes(q));
  const wrap = document.getElementById("membersTableWrap");
  if (!filtered.length) return void (wrap.innerHTML = `<div class="empty-state">No members found.</div>`);
  wrap.innerHTML = `
    <table>
      <thead><tr><th>ID</th><th>Name</th><th>Email</th><th>Borrowed</th><th>Fine</th><th>Action</th></tr></thead>
      <tbody>${filtered.map((m) => {
        const activeIssues = getUserActiveIssues(m.id);
        const fine = activeIssues.reduce((sum, issue) => sum + calculateFine(issue.dueDate), 0);
        return `<tr>
          <td>${m.id}</td><td>${m.name}</td><td>${m.email}</td><td>${activeIssues.length}</td><td>Rs ${fine}</td>
          <td><button class="btn btn-danger remove-member" data-id="${m.id}">Remove</button></td>
        </tr>`;
      }).join("")}</tbody>
    </table>
  `;
  wrap.querySelectorAll(".remove-member").forEach((btn) => btn.addEventListener("click", () => removeMember(btn.dataset.id)));
}

function renderNotifications() {
  const notices = state.data.notices.slice().reverse();
  appRoot.innerHTML = `
    <div class="section-card card">
      <div class="section-head"><h3>Notices</h3>${state.role === "librarian" ? `<button id="sendNoticeBtn" class="btn btn-primary">Send Notice</button>` : ""}</div>
      ${notices.length ? notices.map((n) => `
        <div class="card" style="padding:12px;margin-bottom:10px;">
          <p style="margin:0 0 6px;">${n.message}</p>
          <small style="color:var(--muted)">${new Date(n.createdAt).toLocaleString()}</small>
        </div>`).join("") : `<div class="empty-state">No notices yet.</div>`}
    </div>
  `;
  if (state.role === "librarian") document.getElementById("sendNoticeBtn").addEventListener("click", openNoticeModal);
}

function renderSearchBooks() {
  appRoot.innerHTML = `
    <div class="section-card card">
      <div class="section-head"><h3>Search Books</h3><input id="searchInputUser" placeholder="Search by title / author..." /></div>
      <div id="searchResultWrap"></div>
    </div>
  `;
  document.getElementById("searchInputUser").addEventListener("input", (e) => renderSearchResults(e.target.value));
  renderSearchResults("");
}

function renderSearchResults(query) {
  const q = query.toLowerCase();
  const rows = state.data.books.filter((b) => `${b.title} ${b.author}`.toLowerCase().includes(q));
  const wrap = document.getElementById("searchResultWrap");
  if (!rows.length) return void (wrap.innerHTML = `<div class="empty-state">No matching books.</div>`);
  wrap.innerHTML = `
    <table>
      <thead><tr><th>Title</th><th>Author</th><th>Available Copies</th><th>Status</th></tr></thead>
      <tbody>${rows.map((b) => `
        <tr><td>${b.title}</td><td>${b.author}</td><td>${b.copiesAvailable}</td>
        <td>${statusTag(b.copiesAvailable > 0 ? "Available" : "Issued", b.copiesAvailable > 0 ? "green" : "red")}</td></tr>
      `).join("")}</tbody>
    </table>
  `;
}

function renderBorrowedBooks() {
  const user = getActiveUser();
  const borrowed = getUserActiveIssues(user?.id);
  appRoot.innerHTML = `
    <div class="section-card card">
      <div class="section-head"><h3>Borrowed Books</h3></div>
      ${borrowed.length ? `<table>
        <thead><tr><th>Book</th><th>Due Date</th><th>Status</th><th>Fine</th></tr></thead>
        <tbody>${borrowed.map((i) => `<tr>
          <td>${bookName(i.bookId)}</td><td>${i.dueDate}</td>
          <td>${statusTag(isOverdue(i.dueDate) ? "Overdue" : daysUntil(i.dueDate) <= 2 ? "Due Soon" : "Issued", isOverdue(i.dueDate) ? "red" : daysUntil(i.dueDate) <= 2 ? "yellow" : "green")}</td>
          <td>Rs ${calculateFine(i.dueDate)}</td></tr>`).join("")}</tbody>
      </table>` : `<div class="empty-state">No borrowed books.</div>`}
    </div>
  `;
}

function renderProfile() {
  const user = getActiveUser();
  const history = state.data.issues.filter((i) => i.userId === user?.id);
  appRoot.innerHTML = `
    <div class="section-card card">
      <div class="section-head"><h3>User Profile</h3></div>
      ${user ? `<p><strong>Name:</strong> ${user.name}</p><p><strong>ID:</strong> ${user.id}</p><p><strong>Email:</strong> ${user.email}</p>` : `<div class="empty-state">No user selected.</div>`}
    </div>
    <div class="section-card card">
      <div class="section-head"><h3>Borrow History</h3></div>
      ${history.length ? issuesTable(history.slice().reverse()) : `<div class="empty-state">No history yet.</div>`}
    </div>
  `;
  bindReturnButtons();
}

function openAddBookModal() {
  openModal("Add Book", [field("title", "Title", "text"), field("author", "Author", "text"), field("copies", "Copies", "number", "1")], (data) => {
    const copies = Number(data.copies);
    if (!data.title.trim() || !data.author.trim() || !Number.isInteger(copies) || copies < 1) return "Please enter valid title, author, and copies.";
    state.data.books.push({ id: "B" + String(Date.now()).slice(-4), title: data.title.trim(), author: data.author.trim(), copiesTotal: copies, copiesAvailable: copies });
    saveData(); closeModal(); render();
  });
}

function openAddMemberModal() {
  openModal("Add User", [field("name", "Name", "text"), field("email", "Email", "email")], (data) => {
    if (!data.name.trim() || !/\S+@\S+\.\S+/.test(data.email)) return "Enter valid name and email.";
    const id = "U" + String(Date.now()).slice(-3);
    state.data.members.push({ id, name: data.name.trim(), email: data.email.trim(), borrowHistory: [] });
    saveData();
    hydrateMemberLoginList();
    closeModal();
    render();
  });
}

function openIssueModal() {
  const availableBooks = state.data.books.filter((b) => b.copiesAvailable > 0);
  if (!availableBooks.length) return alert("No books available to issue.");
  if (!state.data.members.length) return alert("No members available.");
  openModal("Issue Book", [
    selectField("bookId", "Book", availableBooks.map((b) => ({ value: b.id, text: `${b.title} (${b.copiesAvailable})` }))),
    selectField("userId", "User", state.data.members.map((m) => ({ value: m.id, text: `${m.name} (${m.id})` }))),
    field("days", "Issue Duration (days)", "number", "7")
  ], (data) => {
    const days = Number(data.days);
    if (!data.bookId || !data.userId || !Number.isInteger(days) || days < 1 || days > 60) return "Enter valid inputs.";
    const book = state.data.books.find((b) => b.id === data.bookId);
    if (!book || book.copiesAvailable < 1) return "Book is not available.";
    book.copiesAvailable -= 1;
    state.data.issues.push({
      id: "I" + Date.now(),
      bookId: data.bookId,
      userId: data.userId,
      issueDate: todayISO(),
      dueDate: new Date(Date.now() + days * DAY_MS).toISOString().slice(0, 10),
      returnDate: null,
      status: "issued"
    });
    saveData(); closeModal(); render();
  });
}

function openNoticeModal() {
  openModal("Send Notice to All Users", [field("message", "Message", "text")], (data) => {
    if (!data.message.trim() || data.message.trim().length < 4) return "Message must be at least 4 characters.";
    state.data.notices.push({ id: "N" + Date.now(), message: data.message.trim(), createdAt: new Date().toISOString() });
    saveData(); closeModal(); render();
  });
}

function openModal(title, fields, onSubmit) {
  modalTitle.textContent = title;
  modalForm.innerHTML = `${fields.join("")}<div id="formError" class="error"></div><button class="btn btn-primary" type="submit">Submit</button>`;
  modalOverlay.classList.remove("hidden");
  modalForm.onsubmit = (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(modalForm).entries());
    document.getElementById("formError").textContent = onSubmit(data) || "";
  };
}

function closeModal() {
  modalOverlay.classList.add("hidden");
  modalForm.onsubmit = null;
}

function bindReturnButtons() {
  document.querySelectorAll(".return-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const issue = state.data.issues.find((i) => i.id === btn.dataset.id);
      if (!issue || issue.status !== "issued") return;
      issue.status = "returned";
      issue.returnDate = todayISO();
      const book = state.data.books.find((b) => b.id === issue.bookId);
      if (book) book.copiesAvailable += 1;
      const member = state.data.members.find((m) => m.id === issue.userId);
      if (member) member.borrowHistory = [...(member.borrowHistory || []), issue.id];
      saveData();
      render();
    });
  });
}

function removeBook(id) {
  if (state.data.issues.some((i) => i.bookId === id && i.status === "issued")) return alert("Cannot remove a currently issued book.");
  state.data.books = state.data.books.filter((b) => b.id !== id);
  saveData();
  render();
}

function removeMember(id) {
  if (state.data.issues.some((i) => i.userId === id && i.status === "issued")) return alert("Member has active borrowed books.");
  state.data.members = state.data.members.filter((m) => m.id !== id);
  hydrateMemberLoginList();
  saveData();
  render();
}

function field(name, label, type, value = "") {
  return `<div class="field"><label>${label}</label><input name="${name}" type="${type}" value="${value}" required /></div>`;
}
function selectField(name, label, options) {
  return `<div class="field"><label>${label}</label><select name="${name}">${options.map((o) => `<option value="${o.value}">${o.text}</option>`).join("")}</select></div>`;
}
function statCard(label, value) { return `<div class="stat-card card"><h4>${label}</h4><p>${value}</p></div>`; }
function statusTag(text, color) { return `<span class="status status-${color}">${text}</span>`; }
function getActiveUser() { return state.data.members.find((m) => m.id === state.activeUserId); }
function getUserActiveIssues(userId) { return state.data.issues.filter((i) => i.userId === userId && i.status === "issued"); }
function bookName(id) { return state.data.books.find((b) => b.id === id)?.title || id; }
function memberName(id) { return state.data.members.find((m) => m.id === id)?.name || id; }
function isOverdue(dateStr) { return new Date(dateStr).getTime() < Date.now() - DAY_MS; }
function daysUntil(dateStr) { return Math.ceil((new Date(dateStr).getTime() - Date.now()) / DAY_MS); }
function calculateFine(dueDate, status = "issued") {
  if (status !== "issued") return 0;
  return Math.max(0, Math.ceil((Date.now() - new Date(dueDate).getTime()) / DAY_MS)) * state.data.finePerDay;
}
function getUnreadCount() {
  const lastSeen = state.role === "librarian" ? state.data.readState.librarianSeenAt : state.data.readState.userSeenAt[state.activeUserId] || "";
  return state.data.notices.filter((n) => !lastSeen || new Date(n.createdAt) > new Date(lastSeen)).length;
}
function markNoticesAsRead() {
  const now = new Date().toISOString();
  if (state.role === "librarian") state.data.readState.librarianSeenAt = now;
  else state.data.readState.userSeenAt[state.activeUserId] = now;
  saveData();
}
function todayISO() { return new Date().toISOString().slice(0, 10); }
