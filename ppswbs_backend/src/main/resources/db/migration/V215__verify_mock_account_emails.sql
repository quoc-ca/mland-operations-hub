-- Mark seeded and mock test accounts as email-verified in local database records
-- so they align with their Firebase Auth emailVerified=true status under the Email Verification Gate.
UPDATE accounts
SET email_verified_at = COALESCE(email_verified_at, NOW(6)),
    updated_at = NOW(6)
WHERE email_verified_at IS NULL
  AND (
    LOWER(login_email) LIKE '%@mland.vn'
    OR LOWER(login_email) LIKE '%@mland.local'
    OR LOWER(login_email) LIKE '%@mland.test'
    OR LOWER(login_email) LIKE '%@test.com'
    OR LOWER(login_email) LIKE '%@example.com'
    OR LOWER(login_email) IN (
      'admin@gmail.com',
      'manager@gmail.com',
      'staff@gmail.com',
      'member@gmail.com'
    )
  );
