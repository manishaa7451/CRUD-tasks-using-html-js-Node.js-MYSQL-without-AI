# User CRUD Application

A single-page user directory built with HTML, CSS, browser JavaScript, Node.js, Express, the `cors` middleware, `mysql2`, and MySQL. Registering, listing, editing, and deleting happen from `index.html`; JSON APIs carry data between the browser and server.

## Architecture

```text
index.html + script.js (browser)
					| HTTP requests with JSON
					v
Node.js + Express (server.js)
					| parameterized SQL via mysql2
					v
MySQL database (crud_task.users)
```

The frontend is served by Express from this project directory. Since both the page and API normally use `http://localhost:3000`, browser requests are same-origin. CORS configuration is available for a separately hosted frontend.

## Requirements

- Node.js 18 or newer and npm
- MySQL 8 or a compatible MySQL server

## Implementation and setup steps

### 1. Understand `package.json`

`package.json` is the project manifest. It describes the app name and version, CommonJS module mode, startup script, and direct npm dependencies. Here, `express` handles HTTP routing and static files, `cors` sets cross-origin response headers, and `mysql2` provides the MySQL promise API. `package-lock.json` records exact dependency versions so installs are reproducible.

After cloning the project, install the declared packages from the project directory:

```powershell
npm install
```

The `start` script runs `node server.js`, so `npm start` is equivalent to `node server.js`. The existing `test` script is only a placeholder; this project does not currently have an automated test suite.

### 2. Create the MySQL database

Start the MySQL service and create the database using MySQL Workbench or a MySQL shell:

```sql
CREATE DATABASE crud_task
	CHARACTER SET utf8mb4
	COLLATE utf8mb4_unicode_ci;
```

The server creates the `users` table during startup with `CREATE TABLE IF NOT EXISTS`. See [DATABASE.md](DATABASE.md) for its schema, each query, and notes for an already-existing table. This statement creates a missing table; it does not migrate or repair a table that already exists.

### 3. Configure database access and the port

Defaults are `DB_HOST=localhost`, `DB_USER=root`, `DB_PASSWORD=` (empty), `DB_NAME=crud_task`, and `PORT=3000`. If your local configuration differs, set environment variables in PowerShell before starting the app:

```powershell
$env:DB_HOST = "localhost"
$env:DB_USER = "root"
$env:DB_PASSWORD = "your-mysql-password"
$env:DB_NAME = "crud_task"
$env:PORT = "3000"
$env:CORS_ORIGIN = "http://localhost:5173"
```

`CORS_ORIGIN` is optional. The configured server port's `localhost` and `127.0.0.1` origins are allowed automatically. Add a different frontend origin here; multiple origins can be comma-separated. These environment values apply to the current terminal session. Do not commit real database credentials.

### 4. Start Node.js and open the application

```powershell
node server.js
```

The process first connects to MySQL and runs the table-creation statement. Only after that succeeds does Express listen on the configured port (3000 by default). Open [http://localhost:3000](http://localhost:3000) in a browser. Alternatively, run `npm start`.

The protocol is HTTP: the browser sends requests such as `GET /api/users` to the server's host and port. Express serves `index.html`, `script.js`, CSS, and API responses. Keep the Node process running while using the app. Do not open `index.html` directly as a `file://` URL: the API needs the Express server. A production deployment should use HTTPS and a production-grade database account.

### 5. Capture and validate form data in the frontend

The registration form in `index.html` uses named and labelled fields for first name, last name, email, and password. Browser attributes (`required`, `type="email"`, `maxlength`, `minlength`) describe the expected input. The form has `novalidate` so JavaScript can explicitly call `reportValidity()` from the submit handler. On edit, the password becomes optional; an empty password means keep the existing one.

`script.js` reads each value from the input elements, trims text fields, and builds a JavaScript object. It does not store user data in `localStorage` or `sessionStorage`: the directory array only remains in page memory until refresh/navigation. Password values are sent only for create, or if the user explicitly changes a password while editing.

Example from the submit flow:

```js
const payload = {
		firstname: document.getElementById('firstname').value.trim(),
		lastname: document.getElementById('lastname').value.trim(),
		email: document.getElementById('email').value.trim(),
		password: passwordInput.value
};

if (editingId && !payload.password) delete payload.password;
```

Frontend validation improves usability, but is not a security boundary: clients can bypass browser checks and send requests directly. The server validates every write independently.

### 6. Send HTTP requests from frontend to backend

`requestJson()` uses the browser `fetch()` API. The frontend serializes a payload with `JSON.stringify`, identifies JSON using `Content-Type: application/json`, awaits the response, parses JSON, and checks `response.ok`. A non-success status becomes an exception so the page can show the API's message instead of silently appearing successful.

The create and update paths use different HTTP methods and URLs:

```js
const url = wasEditing ? `/api/users/${editingId}` : '/api/users';
const method = wasEditing ? 'PUT' : 'POST';

await requestJson(url, {
		method,
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
});
```

After a successful mutation, the page calls `GET /api/users` again and redraws its in-memory list. The operation stays on `index.html`; there is no form redirect or full-page navigation.

### 7. Parse and validate in Express

`express.json({ limit: '16kb' })` parses JSON request bodies into `req.body` and rejects oversized or malformed JSON. The shared `validateUser()` routine checks that input is an object, trims names, lowercases and checks the email, enforces field lengths, and applies the password policy. Create requires a password; update permits an omitted or empty password. Update/delete also require a positive safe-integer ID.

The API uses `if` conditions for required fields, format/length checks, duplicate emails, invalid IDs, and missing records. The routes use `try/catch` around asynchronous database work: expected validation outcomes return 400/404/409 responses, and unexpected database failures return a JSON 500 response. Duplicate checks improve the response, while MySQL's duplicate-key error is also handled in case of a race.

### 8. Execute parameterized MySQL operations

`mysql2/promise` supplies a connection pool. Each API route awaits SQL execution and uses `?` placeholders for values. The user values are passed separately from the SQL string, preventing them from being treated as SQL syntax. The database guide covers the exact SELECT, INSERT, UPDATE, DELETE, and table-creation statements.

Passwords are never selected for the frontend. On create, Node.js generates a random salt and uses `crypto.scrypt` to derive a password hash before insertion. On update, a password is re-hashed only if a new password was supplied. Existing rows are not automatically migrated by the table-creation statement.

### 9. Return JSON and update the page

Express serializes results with `res.json()`. A successful create returns HTTP 201 and a public user object; list returns HTTP 200 and an array; update/delete return HTTP 200 with a message. The client handles status codes and network failures, updates the status text, refreshes the list on success, and re-enables buttons in `finally` blocks.

## CRUD API reference

| Method | Route | Purpose | Typical success |
| --- | --- | --- | --- |
| `GET` | `/api/users` | Read all users (no password column) | `200` with JSON array |
| `POST` | `/api/users` | Create a user | `201` with created user's public fields |
| `PUT` | `/api/users/:id` | Update a user's name/email and optional password | `200` with JSON message |
| `DELETE` | `/api/users/:id` | Delete a user | `200` with JSON message |

Invalid input or IDs return `400`; an email conflict returns `409`; an unknown update/delete ID returns `404`; unexpected server/database errors return `500`. Unknown `/api` routes return `404` JSON.

Example create request body:

```json
{
	"firstname": "Avery",
	"lastname": "Morgan",
	"email": "avery@example.com",
	"password": "long-enough-password"
}
```

For update, send the same names/email and include `password` only to change it.

## Conditions and loops in this application

- **Conditions:** `if` statements enforce required values, input lengths, email format, valid record IDs, duplicate checks, API response success, and whether an update includes a new password.
- **Exception flow:** `try/catch/finally` handles asynchronous requests. Errors are displayed in the status area, and `finally` re-enables a button even after a failed request.
- **Filtering:** `Array.filter()` scans the in-memory users array and returns users matching the search text.
- **Rendering:** `Array.forEach()` creates one table row per matching user; the backend query orders rows by descending ID.
- **No manual loop:** The implementation uses array iteration methods rather than explicit `for`/`while` loops. The important behavior is still iterative: each user is examined or rendered in turn.
- **Password branch:** On update, SQL includes `password = ?` only when a new password is provided, so a blank edit does not erase the stored password.

## HTTP, port, Node.js, and CORS

- **Node.js** runs `server.js` outside the browser. The process handles incoming HTTP requests while asynchronous MySQL work is awaited.
- **Express** maps HTTP method/path pairs to handlers and serves static frontend files.
- **Port** identifies the server endpoint on the machine. The default URL is `http://localhost:3000`; set `PORT` to change it, then use the matching URL.
- **HTTP methods** describe the operation: `GET` reads, `POST` creates, `PUT` updates, and `DELETE` removes.
- **JSON** is the request/response format for the API. It is not the database format; `mysql2` maps it to SQL values and maps rows back to JavaScript objects.
- **CORS** is a browser policy for cross-origin requests. The `cors` package allows requests without an Origin header and an allowlist consisting of this server's local origins plus `CORS_ORIGIN`. A blocked browser origin receives a 403 JSON response. CORS is not authentication and does not prevent non-browser clients from calling a public API.

## Troubleshooting and limitations

- **MySQL connection refused:** Start the MySQL service and verify `DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, and that the database exists. The HTTP server only starts after its database initialization succeeds.
- **Port already in use:** Choose another `PORT`, restart Node, and open the URL with that port.
- **CORS error:** Add the exact frontend origin (scheme, host, and port) to `CORS_ORIGIN`, restart the server, and check the browser's origin. Same-origin hosting does not need an extra origin.
- **Duplicate email:** The API returns 409. Existing databases may contain duplicates or lack a unique email index; inspect the data before applying a schema migration.
- **Existing table:** `CREATE TABLE IF NOT EXISTS` does not alter it. Compare it with the schema in [DATABASE.md](DATABASE.md) and plan a backup/migration if needed.
- **Security scope:** This is a learning CRUD example and has no authentication or authorization. Anyone who can reach the API can attempt CRUD operations. Add access control, HTTPS, secure secrets, rate limiting, and production database permissions before exposing it publicly.

## Related guides

- [DATABASE.md](DATABASE.md): schema, SQL statement walkthrough, data rules, and migration notes.
- [INTERVIEW_QA.md](INTERVIEW_QA.md): full-stack CRUD interview questions and project-specific answers.