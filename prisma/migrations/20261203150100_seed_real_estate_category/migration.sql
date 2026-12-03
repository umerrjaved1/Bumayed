-- The real-estate category row, so live databases get it without the dev seed.
-- Separate from the enum migration: a new enum value cannot be used in the
-- transaction that adds it.
INSERT INTO "categories" ("id", "code", "nameEn", "nameAr", "slug", "sortOrder", "isActive", "updatedAt")
VALUES (gen_random_uuid(), 'REAL_ESTATE', 'Real estate', 'عقارات', 'property', 5, true, CURRENT_TIMESTAMP)
ON CONFLICT ("code") DO NOTHING;
