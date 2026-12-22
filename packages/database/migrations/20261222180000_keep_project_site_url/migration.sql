-- A Project kept a bare hostname, and every link to the site guessed the rest:
-- https, or http on port 3000 for localhost. It now keeps the address itself,
-- so each stored hostname becomes the address those links pointed at.
UPDATE "project"
SET "url" = CASE
  WHEN "url" = 'localhost' THEN 'http://localhost:3000'
  ELSE 'https://' || "url"
END
WHERE "url" NOT LIKE 'http://%' AND "url" NOT LIKE 'https://%';
