class Library {
  constructor(books = [], users = [], loans = []) {
    this.books = books;
    this.users = users;
    this.loans = loans;
    this.currentUser = null;
  }

  async load() {
    const saved = localStorage.getItem("library");
    if (saved) {
      const data = JSON.parse(saved);
      this.books = data.books;
      this.users = data.users;
      this.loans = data.loans;
      if (data.currentUserId) {
        this.currentUser = this.users.find(u => u.id === data.currentUserId) || null;
      }
      return;
    }

    const res = await fetch("seed.json");
    if (!res.ok) {
      throw new Error(`Ошибка сервера: ${res.status}`);
    }
    const data = await res.json();
    this.books = data.books;
    this.users = data.users;
    this.loans = data.loans;
    this.currentUser = null;
  }

  save() {
    const data = {
      books: this.books,
      users: this.users,
      loans: this.loans,
      currentUserId: this.currentUser ? this.currentUser.id : null,
    };
    localStorage.setItem("library", JSON.stringify(data));
  }

  login(login, password) {
    const user = this.users.find(u => u.login === login && u.password === password);
    if (!user) throw new Error("Неверный логин или пароль");
    this.currentUser = user;
    this.save();
    return user;
  }

  logout() {
    this.currentUser = null;
    this.save();
  }

  addBook(data) {
    const title = String(data.title ?? "").trim();
    const author = String(data.author ?? "").trim();
    const year = Number(data.year);
    const genre = String(data.genre ?? "").trim();
    const genres = ["Роман", "Фантастика", "Повесть"];

    if (title.length < 2) throw new Error("Название должно быть не короче 2 символов");
    if (!author) throw new Error("Автор не может быть пустым");
    if (!Number.isInteger(year) || year < 1450 || year > 2026) throw new Error("Год должен быть от 1450 до 2026");
    if (!genres.includes(genre)) throw new Error("Недопустимый жанр");

    const id = this.books.length ? Math.max(...this.books.map(b => b.id)) + 1 : 1;
    const book = {
      id, title, author, year, genre,
      available: data.available === true || data.available === "on" || data.available === "true",
      rating: 0
    };

    this.books.push(book);
    this.save();
    return book;
  }

  takeBook(bookId) {
    if (!this.currentUser) throw new Error("Сначала войдите в систему");
    const book = this.books.find(b => b.id === Number(bookId));
    if (!book) throw new Error("Книга не найдена");
    if (!book.available) throw new Error("Книга уже выдана");

    const activeLoan = this.loans.find(l => l.userId === this.currentUser.id && l.bookId === book.id && !l.returnedAt);
    if (activeLoan) throw new Error("Эта книга уже у вас");

    book.available = false;
    const id = this.loans.length ? Math.max(...this.loans.map(l => l.id)) + 1 : 1;
    const loan = {
      id, userId: this.currentUser.id, bookId: book.id,
      takenAt: new Date().toISOString().slice(0, 10),
      returnedAt: null, rating: null
    };

    this.loans.push(loan);
    this.save();
    return loan;
  }

  getHistory() {
    if (!this.currentUser) return [];
    return this.loans
      .filter(l => l.userId === this.currentUser.id)
      .map(l => ({ ...l, book: this.books.find(b => b.id === l.bookId) }))
      .sort((a, b) => b.takenAt.localeCompare(a.takenAt));
  }

  returnBook(loanId) {
    if (!this.currentUser) throw new Error("Сначала войдите в систему");
    const loan = this.loans.find(l => l.id === Number(loanId) && l.userId === this.currentUser.id);
    if (!loan) throw new Error("Запись не найдена");
    if (loan.returnedAt) throw new Error("Книга уже возвращена");

    loan.returnedAt = new Date().toISOString().slice(0, 10);
    const book = this.books.find(b => b.id === loan.bookId);
    if (book) book.available = true;

    this.save();
    return loan;
  }

  rateLoan(loanId, rating) {
    if (!this.currentUser) throw new Error("Сначала войдите в систему");
    const value = Number(rating);
    if (!Number.isInteger(value) || value < 1 || value > 5) throw new Error("Оценка от 1 до 5");
    const loan = this.loans.find(l => l.id === Number(loanId) && l.userId === this.currentUser.id);
    if (!loan) throw new Error("Запись не найдена");

    loan.rating = value;
    this.save();
    return loan;
  }
}
window.Library = Library;