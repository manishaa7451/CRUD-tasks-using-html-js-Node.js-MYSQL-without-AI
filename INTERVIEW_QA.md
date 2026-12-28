# Full-Stack CRUD Interview Questions and Answers

These answers use the user directory in this project as the concrete example. The stack is HTML/CSS and browser JavaScript, Node.js, Express, CORS, `mysql2`, and MySQL.

## Architecture and data flow

### 1. What does CRUD mean?

CRUD means Create, Read, Update, and Delete. This app maps them to `POST /api/users`, `GET /api/users`, `PUT /api/users/:id`, and `DELETE /api/users/:id`. The browser calls these endpoints from `index.html` through `script.js`.

### 2. Describe the request path from form submission to MySQL.

The browser reads and validates form controls, builds a JavaScript object, serializes it with `JSON.stringify()`, and sends it using `fetch()`. Express parses JSON into `req.body`; the route validates it again, executes parameterized SQL using the `mysql2/promise` pool, and serializes the result as JSON. The browser checks the status, displays a message, and reloads the list.

### 3. Why validate input on both frontend and backend?

Frontend checks improve usability and give fast feedback. They can be bypassed, so they cannot be trusted for data integrity or security. Backend validation protects the database regardless of how a client sends a request. This project checks required fields, lengths, email format, password rules, and numeric IDs on the server.

### 4. How does the application avoid page redirects during CRUD operations?

The form submit handler calls `event.preventDefault()`. It sends asynchronous `fetch()` requests to the API, handles their JSON responses, and redraws the table in the current page. The only document load is opening the app itself.

### 5. Where is the user's data stored in the browser?

The current directory is held in the `users` JavaScript array while the page is open. It is not written to `localStorage` or `sessionStorage`. The database is the persistent source of truth; on page load or after a mutation, the client requests the current list again.

## Node.js, Express, and HTTP

### 6. What is Node.js doing here?

Node.js runs the backend JavaScript process. It loads `server.js`, creates the Express application and MySQL pool, initializes the table, and listens for HTTP requests. It also provides the built-in `crypto` module used for password hashing.

### 7. Why use Express?

Express provides middleware and a clear way to map HTTP methods and URL paths to handlers. This app uses `express.json()` to parse request bodies, `cors()` for cross-origin policy, `express.static()` to serve the frontend, and route handlers for each API operation.

### 8. Why use `GET`, `POST`, `PUT`, and `DELETE`?

They communicate the operation being performed. `GET` reads data, `POST` creates a record, `PUT` updates a selected record, and `DELETE` removes it. The ID in `/api/users/:id` tells update and delete which row to target.

### 9. What is the port, and how does the app use it?

A port identifies a network service on a host. The server uses `PORT` from the environment or defaults to 3000. The browser connects to `http://localhost:3000`; the same Express process serves both the HTML and API. If the port changes, the browser must use the new port too.

### 10. What is JSON middleware doing?

`express.json({ limit: '16kb' })` reads a JSON request body, parses it, and assigns the parsed value to `req.body`. The limit caps the request body size. Invalid JSON is handled by the server's error middleware.

### 11. What is CORS? Does it secure the API?

CORS is a browser-enforced policy that controls whether JavaScript on one origin may read a response from another origin. This server allows its local origins and any additional `CORS_ORIGIN` values. It is not authentication or authorization: non-browser clients can still call the API, so protected applications need access control too.

### 12. How are HTTP errors presented to the frontend?

The `requestJson()` helper parses the JSON response, checks `response.ok`, and throws an `Error` with the server message for non-2xx statuses. The caller catches it and displays the message in the page status region. This distinguishes expected API failures from a success response.

## JavaScript and control flow

### 13. How does the code handle conditions and loops?

`if` conditions reject missing or malformed fields, invalid IDs, duplicate emails, missing rows, and decide whether an update includes a password. `try/catch` handles asynchronous API/database errors and `finally` re-enables controls. On the frontend, `filter()` iterates through users for search and `forEach()` renders matching rows. The code uses array iteration methods instead of explicit `for` or `while` loops.

### 14. Why use `async` and `await`?

Network requests and database queries take time. `async`/`await` lets the code wait for `fetch()` or `pool.execute()` without blocking the Node.js event loop or freezing the browser UI. `try/catch/finally` provides a clear success/error/cleanup path around those operations.

### 15. What does `JSON.stringify()` do, and why is it used?

It converts a JavaScript object into JSON text so it can be transmitted as an HTTP request body. The frontend also sets `Content-Type: application/json`, which tells Express to parse the body using JSON middleware.

### 16. How does the search work?

The frontend lowercases the search text and uses `users.filter()` to keep rows whose combined first name, last name, or email contains that text. It filters the already-loaded array, so it does not issue a database query for every keystroke.

## Database and security

### 17. Why use `mysql2/promise` and a connection pool?

`mysql2/promise` returns promises, making database calls easy to await. A pool reuses database connections across requests, manages a configurable number of concurrent connections, and avoids the overhead of creating a new connection for every query.

### 18. How are SQL injection risks reduced?

The server uses `pool.execute(sql, values)` with `?` placeholders. User values are bound separately instead of concatenated into SQL. This keeps submitted names and emails as values, not executable SQL syntax. Dynamic SQL is limited to a fixed password assignment fragment selected by server logic; user-provided data remains parameterized.

### 19. What is the purpose of the `users` table constraints?

`id` is the primary key and auto-increments. Required columns are `NOT NULL`. The email has a unique constraint so MySQL can enforce uniqueness even if concurrent requests pass the API's pre-check. Name and email lengths are bounded. `created_at` gets its value from a timestamp default.

### 20. How are passwords stored?

The server generates a random salt and derives a 64-byte value using Node.js `crypto.scrypt`. It stores the algorithm label, salt, and derived value, not the submitted password. Passwords are excluded from list responses. Passwords should not be encrypted reversibly or returned to the browser. Existing rows are not automatically re-hashed by `CREATE TABLE IF NOT EXISTS`.

### 21. Why use a salt with a password hash?

A random per-password salt ensures identical passwords produce different stored hashes and makes precomputed hash tables less useful. `scrypt` is deliberately computationally expensive compared with a general-purpose hash. A real login system must also implement safe password verification and account protections; this CRUD app does not include login or authentication.

### 22. How does update preserve the old password?

When editing, the password field is optional. If left blank, the browser removes the `password` property from the payload. The server only adds `password = ?` to the SQL when a new password is provided. Thus name/email changes do not replace the stored hash.

### 23. What does `CREATE TABLE IF NOT EXISTS` guarantee?

It creates a missing table using the declared schema. It does not update an existing table to match that schema. Existing installations may need a separately planned migration, and duplicate emails must be reviewed before adding a unique index.

### 24. How does the API map SQL results to status codes?

Invalid request data returns 400, an existing email returns 409, a missing record returns 404, a successful create returns 201, successful read/update/delete returns 200, and unexpected database or server errors return 500. The API sends JSON for these outcomes.

## Project and deployment

### 25. What is `package.json` for?

It is npm's project manifest. It declares package metadata, module format, scripts such as `start`, and direct dependencies such as Express, CORS, and `mysql2`. `package-lock.json` locks the dependency graph so another install can reproduce package versions. `npm install` reads these files and creates `node_modules`.

### 26. How do you run the application?

Install packages with `npm install`, start MySQL, create `crud_task`, configure database environment variables if needed, then run `node server.js` or `npm start`. Open the URL using the configured port. The server must remain running while the user interacts with the page.

### 27. What would you change before exposing this publicly?

Add authentication and per-operation authorization, use HTTPS, use a least-privilege database account, put credentials in a secret manager, add request rate limits and logging, and define production CORS origins. Review database migrations and backups. Add automated tests for validation, route behavior, and database error cases. The current example intentionally has no authentication, so anyone able to reach it can attempt its CRUD routes.

## Database reference

For the exact schema and an explanation of every query, see [DATABASE.md](DATABASE.md). For setup and the complete frontend-to-backend walkthrough, see [README.md](README.md).
