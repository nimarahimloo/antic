-- Keep the original upload path separate from the public derivative.
ALTER TABLE "Media" ADD COLUMN "originalStoragePath" TEXT;
