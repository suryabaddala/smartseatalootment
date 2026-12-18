# Smart Seat Allotment System – Examination Seating

A MERN application designed around the examination seating problem statement. It has exactly two account modules: **Student** and **Admin**.

## Main features
- Student and Admin registration/login with role-specific access.
- Password hashing with bcrypt, JWT sessions, input validation and authentication rate limiting.
- Admin manages departments through student records, examinations, buildings and halls.
- Automatic seating plan generation with department separation. Each hall is assigned to one department for an exam.
- Detects students already assigned to another exam with an overlapping date/time.
- Student portal displays only the logged-in student's examination and seat details.
- CSV export for generated seating plans.

## Requirements
- Node.js 20 or later recommended
- MongoDB Community Server running locally
- VS Code

## Setup
1. Extract the ZIP and open this folder in VS Code.
2. Run `npm install` and `npm run install:all`.
3. Copy `backend/.env.example` to `backend/.env`.
4. Set a private JWT secret of at least 32 characters and a private Admin registration code.
5. Start MongoDB.
6. Run `npm run dev` from the project root.
7. Open `http://localhost:5173`.

## Environment
`backend/.env` should contain:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/smart_seat_allotment
JWT_SECRET=replace_with_a_random_secret_at_least_32_characters_long
CLIENT_URL=http://localhost:5173
STAFF_REGISTRATION_CODE=choose_a_private_admin_registration_code
```

## First Admin
Register through the Admin module using the private `STAFF_REGISTRATION_CODE` from `backend/.env`. Do not publish or share this code publicly. Student registration does not require it.

## Run
```bash
npm run dev
```
Frontend: `http://localhost:5173`  
API health: `http://localhost:5000/api/health`

## Important seating rules
- Student records need a unique roll number and department.
- Add enough active hall capacity before generating a plan.
- To keep departments separate, each department may require one or more entire halls; unused capacity is not shared with another department.
- Review the generated plan before publishing it for a real examination.

## Data migration note
This version no longer exposes admissions, courses, counselling, applications or merit-allotment endpoints. Existing MongoDB student accounts remain compatible when the same database is used. Old admission-related collections, if any, are not automatically deleted.
