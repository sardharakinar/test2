ALTER TABLE "tenants" ADD COLUMN "storage_limit_mb" INTEGER,
ADD COLUMN "max_image_mb" INTEGER,
ADD COLUMN "max_video_mb" INTEGER,
ADD COLUMN "max_images_per_product" INTEGER,
ADD COLUMN "max_videos_per_product" INTEGER;
