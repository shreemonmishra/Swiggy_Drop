# Controllers

The in-memory demo keeps small request handlers close to their routes so the project runs without a database. As persistence is enabled, move the corresponding route handlers into this directory one resource at a time; the Mongoose schemas in `models/schemas.js` are ready for that migration.
