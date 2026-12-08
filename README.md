# SmartDedup

A web app that finds duplicate files and shows how much storage you can save.

**Stack:** React, Tailwind CSS, Django REST Framework, MySQL-compatible TiDB/MySQL, JWT.

## Features

- Register and sign in; protected pages use JWT authentication.
- Start a free trial without registering; trial usernames use `trial_` plus six lowercase hexadecimal characters.
- Explicitly logging out deletes the trial account, uploaded files, scan history, and stored chunks. Closing the browser alone does not end the trial.
- Account passwords require at least 8 characters, including a number and a special character.
- Recover forgotten passwords by verifying a one-time email code.
- Delete an account and its uploaded files, scan history, and stored chunks from Settings.
- Upload and manage files, then scan for duplicates using file-level or block-level deduplication.
- Choose fixed-size or content-defined chunking (CDC) for block-level scans.
- Review scan history, duplicate files, shared blocks, storage analytics, and reports.
- Review cleanup candidates, and manage profile, notifications, and preferences.
- Store uploaded files and content-addressed chunks in the backend media directory.

## Project structure

```text
SmartDedup/
├── backend/
│   ├── accounts/       Authentication and user account API
│   ├── files/          File upload and management API
│   ├── scans/          Deduplication, chunking, and scan API
│   ├── config/         Django project settings and routes
│   ├── manage.py
│   └── requirements.txt
├── frontend/
│   ├── public/images/  README screenshots
│   └── src/
│       ├── components/
│       └── pages/      Dashboard, scans, explorers, cleanup, and account pages
├── .env.example
├── docker-compose.yml
└── README.md
```

## Local MySQL setup

Install and start MySQL Server, then open a terminal and connect as an administrator:

    mysql -u root -p

Run these SQL commands in the MySQL prompt (replace the example password):

    CREATE DATABASE smartdedup CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
    CREATE USER 'smartdedup'@'127.0.0.1' IDENTIFIED BY 'replace-with-a-database-password';
    GRANT ALL PRIVILEGES ON smartdedup.* TO 'smartdedup'@'127.0.0.1';
    FLUSH PRIVILEGES;
    EXIT;

The backend `.env` should set `DB_NAME=smartdedup`, `DB_USER=smartdedup`,
`DB_PASSWORD` to the password used above, `DB_HOST=127.0.0.1`, and `DB_PORT=3306`.
The root `.env.example` includes these settings as a starting point.

For TiDB Cloud, set `DB_HOST`, `DB_PORT` (typically `4000`), `DB_USER`, and
`DB_PASSWORD` from the TiDB **Connect** dialog. Keep `DB_NAME=smartdedup` and set
`DB_SSL_CA` to the path of the downloaded CA certificate so Django verifies the
TLS connection. Keep database passwords out of source control and chat.
The backend uses Django 5.2 LTS with PyMySQL's MySQLdb compatibility adapter,
avoiding native MySQL client compilation in serverless deployment builds.

### Gmail OTP email setup

To deliver password-reset verification codes to an inbox:

1. Enable 2-Step Verification on the Gmail account that will send email.
2. Create a Google App Password. Do not use your regular Gmail password.
3. Set these values in `backend/.env`:

       EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
       EMAIL_HOST=smtp.gmail.com
       EMAIL_PORT=587
       EMAIL_USE_TLS=True
       EMAIL_HOST_USER=your-sender@gmail.com
       EMAIL_HOST_PASSWORD=your-16-character-google-app-password
       DEFAULT_FROM_EMAIL=your-sender@gmail.com

4. Restart Django and request a new verification code.

Never share or commit your App Password. For Docker deployment, set the same email variables
in the root `.env` and set `FRONTEND_URL` to the deployed frontend address.

## Run the backend

    cd backend
    python -m venv venv
    venv\Scripts\activate
    pip install -r requirements.txt
    copy ..\.env.example .env   (then edit .env with your values)
    python manage.py migrate
    python manage.py runserver

## Run the frontend

    cd frontend
    npm install
    npm run dev

## Docker deployment

1. Copy `.env.example` to `.env` and replace every password and secret.
2. Run `docker compose up --build -d`.
3. Open `http://localhost`.

The Compose setup starts MySQL, the Django backend, and an Nginx frontend.
Uploaded files and chunk blobs are stored in the `backend_media` Docker volume.

## Tests and frontend build

Run the backend test suite from the `backend` directory:

    python manage.py test

Build the frontend from the `frontend` directory:

    npm run build

## Screenshots

### Registration

![SmartDedup registration screen](frontend/public/images/smartdedup-registration.png)

### Deduplication Center

![SmartDedup Deduplication Center](frontend/public/images/smartdedup-dedup-center.png)

### Scan Results

![SmartDedup scan results](frontend/public/images/smartdedup-scan-results.png)

### Chunking Guide

![SmartDedup chunking guide](frontend/public/images/smartdedup-chunking-guide.png)