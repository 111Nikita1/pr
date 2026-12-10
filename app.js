const library = new Library(books, users, loans);

let sortField = null;
let sortDirection = 1;

const searchForm = document.getElementById("search-form");
const booksTableBody = document.querySelector("#books tbody");
const booksThead = document.querySelector("#books thead");
const addForm = document.getElementById("add-form");
const myList = document.getElementById("my-list");

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function showMessage(text) {
  let message = document.getElementById("message");

  if (!message) {
    message = document.createElement("p");
    message.id = "message";
    message.className = "error";
    document.querySelector("main").prepend(message);
  }

  message.textContent = text;

  clearTimeout(showMessage.timer);
  showMessage.timer = setTimeout(() => {
    message.textContent = "";
  }, 4000);
}

function act(fn) {
  try {
    fn();
    renderAll();
  } catch (error) {
    showMessage(error.message);
  }
}

function renderAuth() {
  const auth = document.getElementById("auth");

  if (library.currentUser) {
    auth.innerHTML = `
      Вы вошли как <b>${escapeHtml(library.currentUser.name)}</b>.
      <button id="logout-btn" type="button">Выйти</button>
    `;
  } else {
    auth.innerHTML = `
      Гость.
      <button id="login-btn" type="button">Войти</button>
    `;
  }
}

function renderCatalog() {
  const q = searchForm.elements.q.value.trim().toLowerCase();
  const genre = searchForm.elements.genre.value;

  let list = library.books.filter((book) => {
    const matchesQuery =
      !q ||
      book.title.toLowerCase().includes(q) ||
      book.author.toLowerCase().includes(q);

    const matchesGenre = !genre || book.genre === genre;

    return matchesQuery && matchesGenre;
  });

  if (sortField) {
    list = [...list].sort((a, b) => {
      let result = 0;

      if (typeof a[sortField] === "number" && typeof b[sortField] === "number") {
        result = a[sortField] - b[sortField];
      } else {
        result = String(a[sortField]).localeCompare(String(b[sortField]), "ru");
      }

      return result * sortDirection;
    });
  }

  booksTableBody.innerHTML = list
    .map((book) => {
      const rating =
        book.rating === null || book.rating === undefined || book.rating === 0
          ? "—"
          : book.rating;

      return `
        <tr class="book" data-id="${book.id}" data-genre="${escapeHtml(book.genre)}" data-available="${book.available}">
          <td class="title">${escapeHtml(book.title)}</td>
          <td class="author">${escapeHtml(book.author)}</td>
          <td class="year">${book.year}</td>
          <td class="genre">${escapeHtml(book.genre)}</td>
          <td class="rating">${rating}</td>
          <td>
            <button class="take" type="button" ${book.available ? "" : "disabled"}>
              ${book.available ? "Взять" : "Выдана"}
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function renderHistory() {
  if (!library.currentUser) {
    myList.innerHTML = `<li>Войдите, чтобы увидеть свои книги.</li>`;
    return;
  }

  const history = library.getHistory();

  if (!history.length) {
    myList.innerHTML = `<li>История пуста.</li>`;
    return;
  }

  myList.innerHTML = history
    .map((loan) => {
      const book = loan.book;
      const title = book ? book.title : "Книга не найдена";
      const author = book ? book.author : "";

      const options = [1, 2, 3, 4, 5]
        .map(
          (value) => `
            <option value="${value}" ${loan.rating === value ? "selected" : ""}>
              ${value}
            </option>
          `
        )
        .join("");

      return `
        <li data-loan-id="${loan.id}">
          <div>
            <b>${escapeHtml(title)}</b>
            ${author ? `— ${escapeHtml(author)}` : ""}
          </div>
          <div>Взята: ${loan.takenAt}</div>
          ${
            loan.returnedAt
              ? `<div>Возвращена: ${loan.returnedAt}</div>`
              : `<button class="return" type="button" data-loan-id="${loan.id}">Вернуть</button>`
          }
          <label>
            Оценка:
            <select class="rate" data-loan-id="${loan.id}">
              <option value="">—</option>
              ${options}
            </select>
          </label>
        </li>
      `;
    })
    .join("");
}

function renderAll() {
  renderAuth();
  renderCatalog();
  renderHistory();
}

document.getElementById("auth").addEventListener("click", (event) => {
  if (event.target.closest("#login-btn")) {
    document.getElementById("login").classList.remove("hidden");
  }

  if (event.target.closest("#logout-btn")) {
    act(() => library.logout());
    document.getElementById("login").classList.add("hidden");
    document.getElementById("login-error").textContent = "";
  }
});

document.getElementById("login-form").addEventListener("submit", (event) => {
  event.preventDefault();

  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  const errorBox = document.getElementById("login-error");

  errorBox.textContent = "";

  try {
    library.login(data.login.trim(), data.password);
    form.reset();
    document.getElementById("login").classList.add("hidden");
    renderAll();
  } catch (error) {
    errorBox.textContent = error.message;
  }
});

booksThead.addEventListener("click", (event) => {
  const th = event.target.closest("th[data-sort]");

  if (!th) {
    return;
  }

  const field = th.dataset.sort;

  if (sortField === field) {
    sortDirection *= -1;
  } else {
    sortField = field;
    sortDirection = 1;
  }

  renderCatalog();
});

booksTableBody.addEventListener("click", (event) => {
  const button = event.target.closest("button.take");

  if (!button || button.disabled) {
    return;
  }

  const row = button.closest("tr");

  act(() => {
    library.takeBook(row.dataset.id);
  });
});

addForm.addEventListener("submit", (event) => {
  event.preventDefault();

  const form = event.currentTarget;
  const data = Object.fromEntries(new FormData(form));
  const errorBox = document.getElementById("add-error");

  errorBox.textContent = "";

  data.available = form.elements.available.checked;

  try {
    library.addBook(data);
    form.reset();
    renderAll();
  } catch (error) {
    errorBox.textContent = error.message;
  }
});

searchForm.addEventListener("submit", (event) => {
  event.preventDefault();
  renderCatalog();
});

searchForm.addEventListener("input", renderCatalog);
searchForm.addEventListener("change", renderCatalog);

myList.addEventListener("click", (event) => {
  const button = event.target.closest("button.return");

  if (!button) {
    return;
  }

  act(() => {
    library.returnBook(button.dataset.loanId);
  });
});

myList.addEventListener("change", (event) => {
  const select = event.target.closest("select.rate");

  if (!select || !select.value) {
    return;
  }

  act(() => {
    library.rateLoan(select.dataset.loanId, select.value);
  });
});

renderAll();