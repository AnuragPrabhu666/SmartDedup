# SmartDedup

A web app that finds duplicate files and shows how much storage you can save.

**Stack:** React, Tailwind CSS, Django REST Framework, MySQL, JWT.

## Run the backend

    cd backend
    python -m venv venv
    venv\Scripts\activate
    pip install -r requirements.txt
    copy .env.example .env      (then edit .env with your values)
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

The Compose setup starts MySQL, the Django/Gunicorn backend, and an Nginx frontend.
Uploaded files and chunk blobs are stored in the `backend_media` Docker volume.