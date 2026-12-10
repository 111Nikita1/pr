class Library {
  constructor(books, users, loans) {
    this.books = books;
    this.users = users;
    this.loans = loans;
    this.currentUser = null;
  }

  login(login, password) {
    const user = this.users.find(
      (u) => u.login === login && u.password === password
    );

    if (!user) {
      throw new Error("Неверный логин или пароль");
    }

    this.currentUser = user;
    return user;
  }

  logout() {
    this.currentUser = null;
  }

  addBook(data) {
    const title = String(data.title ?? "").trim();
    const author = String(data.author ?? "").trim();
    const year = Number(data.year);
    const genre = String(data.genre ?? "").trim();

    const genres = ["Роман", "Фантастика", "Повесть"];

    if (title.length < 2) {
      throw new Error("Название должно быть не короче 2 символов");
    }

    if (!author) {
      throw new Error("Автор не может быть пустым");
    }

    if (!Number.isInteger(year) || year < 1450 || year > 2026) {
      throw new Error("Год должен быть целым числом от 1450 до 2026");
    }

    if (!genres.includes(genre)) {
      throw new Error("Недопустимый жанр");
    }

    const id = this.books.length
      ? Math.max(...this.books.map((book) => book.id)) + 1
      : 1;

    const book = {
      id,
      title,
      author,
      year,
      genre,
      available:
        data.available === true ||
        data.available === "on" ||
        data.available === "true",
      rating: 0
    };

    if (data.condition) {
      book.condition = data.condition;
    }

    this.books.push(book);
    return book;
  }

  takeBook(bookId) {
    if (!this.currentUser) {
      throw new Error("Сначала войдите в систему");
    }

    const book = this.books.find((b) => b.id === Number(bookId));

    if (!book) {
      throw new Error("Книга не найдена");
    }

    if (!book.available) {
      throw new Error("Книга уже выдана");
    }

    const activeLoan = this.loans.find(
      (loan) =>
        loan.userId === this.currentUser.id &&
        loan.bookId === book.id &&
        !loan.returnedAt
    );

    if (activeLoan) {
      throw new Error("Эта книга уже у вас");
    }

    book.available = false;

    const id = this.loans.length
      ? Math.max(...this.loans.map((loan) => loan.id)) + 1
      : 1;

    const loan = {
      id,
      userId: this.currentUser.id,
      bookId: book.id,
      takenAt: new Date().toISOString().slice(0, 10),
      returnedAt: null,
      rating: null
    };

    this.loans.push(loan);
    return loan;
  }

  getHistory() {
    if (!this.currentUser) {
      return [];
    }

    return this.loans
      .filter((loan) => loan.userId === this.currentUser.id)
      .map((loan) => ({
        ...loan,
        book: this.books.find((book) => book.id === loan.bookId)
      }))
      .sort((a, b) => b.takenAt.localeCompare(a.takenAt));
  }

  returnBook(loanId) {
    if (!this.currentUser) {
      throw new Error("Сначала войдите в систему");
    }

    const loan = this.loans.find(
      (item) =>
        item.id === Number(loanId) &&
        item.userId === this.currentUser.id
    );

    if (!loan) {
      throw new Error("Запись не найдена");
    }

    if (loan.returnedAt) {
      throw new Error("Книга уже возвращена");
    }

    loan.returnedAt = new Date().toISOString().slice(0, 10);

    const book = this.books.find((item) => item.id === loan.bookId);
    if (book) {
      book.available = true;
    }

    return loan;
  }

  rateLoan(loanId, rating) {
    if (!this.currentUser) {
      throw new Error("Сначала войдите в систему");
    }

    const value = Number(rating);

    if (!Number.isInteger(value) || value < 1 || value > 5) {
      throw new Error("Оценка должна быть целым числом от 1 до 5");
    }

    const loan = this.loans.find(
      (item) =>
        item.id === Number(loanId) &&
        item.userId === this.currentUser.id
    );

    if (!loan) {
      throw new Error("Запись не найдена");
    }

    loan.rating = value;
    return loan;
  }
}

window.Library = Library;