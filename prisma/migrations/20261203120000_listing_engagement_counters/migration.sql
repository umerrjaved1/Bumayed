-- Engagement counters per ad: call, WhatsApp and share taps (views already exist).
ALTER TABLE "listings" ADD COLUMN "phoneClicks" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "shareClicks" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "whatsappClicks" INTEGER NOT NULL DEFAULT 0;
