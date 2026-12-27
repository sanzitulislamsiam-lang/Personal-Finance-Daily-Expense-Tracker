# What to change in the SRS

The features R1 to R20 stay the same. These parts of the SRS describe the old, forbidden stack or do not match the outline.

| SRS section | Now written | Change to |
|---|---|---|
| Project Information | Tech stack: MongoDB, Node.js | PHP 8.2, Laravel 12, Blade, MySQL / SQLite |
| 2.4 Backend platform | Node.js (or Python FastAPI) | PHP 8.2 with Laravel 12. No Python |
| 2.4 Database | MongoDB / PostgreSQL / MySQL | MySQL or SQLite |
| 2.5 Primary stack | Node.js, Express.js, React.js, MongoDB | Laravel 12 (MVC), Blade, Eloquent |
| 2.5 Model | Database schemas | Eloquent models in `app/Models` |
| 2.5 View | React-based UI components | Blade templates in `resources/views` |
| 2.5 Controller | Express controllers | Laravel controllers in `app/Http/Controllers` |
| 2.5 AI service | "AI Service (Optional)" | Remove. The forecast is a formula in `ForecastService`, not AI/ML |
| 2.6 Cloud storage | Cloudinary or AWS S3 | Receipts are stored privately on the server |
| 3.1 Architecture | React client, Express API, ODM | One Laravel application: routes, controllers, services, Eloquent models, Blade views |
| 3.2 Stack | React, Tailwind, Express, Mongoose, Vercel, Render | Laravel 12, Blade, CSS, JavaScript, MySQL / SQLite. Hosting: any PHP host |
| 6 Security | JWT | Laravel session login with CSRF protection. Passwords stay bcrypt |
| 6 Performance, availability | 2 s, 500 ms, 99.5% | Keep only what you have measured |
| 4.1 | "Outline, Section 7" for the 20 features | Section 3.1 and 4 |
| 7 | "Section 7.1 of the Project Outline" | Section 10 (sprints) and 10.1 (review) |

## Sections that are still empty and that only the team can fill in

- **7 Sprint history:** Sprint 3 and 4 are missing, and the Sprint 1 and 2 rows describe the old stack. Add the change of stack in 7.1 (Deviations): what happened, why, and when.
- **8 Testing summary:** `php artisan test` runs the automated tests. The test names describe each scenario.
- **9 AI tool usage:** the outline requires this. The move from MERN to Laravel was done with Claude, so list it here.
- **10 Individual contribution:** role and features of each member.
- **Team size:** the outline says four members and the SRS lists three. Ask the faculty if this was approved.
